-- J-24 setup. Apply as the database owner in an approved Supabase environment.
-- Requires existing auth.users, organizations (id, name), user_profiles (user_id),
-- platform_administrators (user_id, active), and organization_memberships
-- (organization_id, user_id, workspace_role, state).
begin;

create table public.hr_admin_invitations (
  token_hash text primary key check (token_hash ~ '^[0-9a-f]{64}$'),
  email text not null check (
    email = lower(email) and char_length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and email not like '%@juant.demo'
  ),
  issued_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default statement_timestamp(),
  expires_at timestamptz not null default (statement_timestamp() + interval '48 hours'),
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users(id) on delete set null
);

create unique index hr_admin_one_redemption_per_email
  on public.hr_admin_invitations (email) where redeemed_at is not null;

-- An Auth user ID reserves one submission. Passwords never enter the application tables.
create table public.hr_admin_registration_attempts (
  user_id uuid primary key,
  token_hash text not null references public.hr_admin_invitations(token_hash) on delete cascade,
  company_name text not null check (char_length(btrim(company_name)) between 1 and 150),
  hotline text not null check (
    hotline ~ '^\+?[0-9(). -]{7,30}$'
    and char_length(regexp_replace(hotline, '[^0-9]', '', 'g')) between 7 and 15
  ),
  address text not null check (char_length(btrim(address)) between 1 and 300),
  logo_type text not null check (logo_type in ('image/png', 'image/jpeg')),
  logo bytea not null check (octet_length(logo) between 1 and 524288),
  expires_at timestamptz not null default (statement_timestamp() + interval '5 minutes')
);

create table public.organization_onboarding_details (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  hotline text not null,
  address text not null,
  logo_type text not null,
  logo bytea not null
);

alter table public.hr_admin_invitations enable row level security;
alter table public.hr_admin_registration_attempts enable row level security;
alter table public.organization_onboarding_details enable row level security;

revoke all on public.hr_admin_invitations, public.hr_admin_registration_attempts,
  public.organization_onboarding_details from public, anon, authenticated, service_role;
grant select (token_hash, redeemed_by) on public.hr_admin_invitations to service_role;
grant select (user_id), delete on public.hr_admin_registration_attempts to service_role;

create function public.issue_hr_admin_invitation(p_email text, p_sender uuid, p_token_hash text)
returns text
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.platform_administrators where user_id = p_sender and active for share;
  if not found then
    raise exception 'Active platform administrator access required' using errcode = '42501';
  end if;

  if exists (select 1 from auth.users where lower(email) = p_email)
    or exists (select 1 from public.hr_admin_invitations where email = p_email and redeemed_at is not null) then
    return 'account_exists';
  end if;

  insert into public.hr_admin_invitations (token_hash, email, issued_by)
    values (p_token_hash, p_email, p_sender);
  return 'issued';
end;
$$;

create function public.read_hr_admin_invitation(p_token_hash text)
returns table (status text, email text)
language sql stable security definer
set search_path = ''
as $$
  with result as (
    select invitation.email, case
      when invitation.token_hash is null then 'invalid'
      when invitation.redeemed_at is not null or exists (
        select 1 from public.hr_admin_invitations as previous
        where previous.email = invitation.email and previous.redeemed_at is not null
      ) then 'used'
      when invitation.expires_at <= statement_timestamp() then 'expired'
      when exists (select 1 from auth.users where lower(auth.users.email) = invitation.email) then 'used'
      else 'ready'
    end as status
    from (values (p_token_hash)) as requested(token_hash)
    left join public.hr_admin_invitations as invitation using (token_hash)
  )
  select status, case when status = 'ready' then email end from result;
$$;

create function public.stage_hr_admin_registration(
  p_user_id uuid, p_token_hash text, p_company_name text, p_hotline text,
  p_address text, p_logo_type text, p_logo_base64 text
)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.read_hr_admin_invitation(p_token_hash) as invitation
    where invitation.status = 'ready'
  ) then
    raise exception 'Invitation is unavailable' using errcode = '22023';
  end if;

  delete from public.hr_admin_registration_attempts where expires_at <= statement_timestamp();
  insert into public.hr_admin_registration_attempts (
    user_id, token_hash, company_name, hotline, address, logo_type, logo
  ) values (
    p_user_id, p_token_hash, btrim(p_company_name), btrim(p_hotline), btrim(p_address),
    p_logo_type, decode(p_logo_base64, 'base64')
  );
end;
$$;

-- Runs inside the Supabase Auth transaction. A failure rolls back the Auth user,
-- organization, logo, membership, and token redemption together.
create function public.complete_hr_admin_registration()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  setup public.hr_admin_registration_attempts%rowtype;
  invite public.hr_admin_invitations%rowtype;
  company_id uuid := gen_random_uuid();
begin
  select * into setup from public.hr_admin_registration_attempts
    where user_id = new.id and expires_at > clock_timestamp() for update;
  if not found then
    raise exception 'Missing or expired HR onboarding submission' using errcode = '22023';
  end if;

  select * into invite from public.hr_admin_invitations where token_hash = setup.token_hash for update;
  if not found or invite.email is distinct from lower(new.email) or invite.redeemed_at is not null
    or invite.expires_at <= clock_timestamp() then
    raise exception 'Invitation is invalid, expired or used' using errcode = '22023';
  end if;

  insert into public.organizations (id, name)
    values (company_id, setup.company_name);
  insert into public.organization_onboarding_details (organization_id, hotline, address, logo_type, logo)
    values (company_id, setup.hotline, setup.address, setup.logo_type, setup.logo);
  insert into public.user_profiles (user_id)
    values (new.id) on conflict (user_id) do nothing;
  insert into public.organization_memberships (organization_id, user_id, workspace_role, state)
    values (company_id, new.id, 'HR', 'Active');

  update public.hr_admin_invitations set redeemed_at = clock_timestamp(), redeemed_by = new.id
    where token_hash = invite.token_hash;
  delete from public.hr_admin_registration_attempts where user_id = new.id;
  return new;
end;
$$;

-- Let regular Auth profile triggers run before checking the membership's
-- profile reference. The deferred work still runs inside the Auth transaction.
-- A server-seeded attempt bound to the exact Auth user ID and email is required.
create constraint trigger complete_hr_admin_registration
  after insert on auth.users
  deferrable initially deferred
  for each row
  when (new.raw_user_meta_data -> 'juant_hr_onboarding' = 'true'::jsonb)
  execute function public.complete_hr_admin_registration();

revoke execute on function public.issue_hr_admin_invitation(text, uuid, text),
  public.read_hr_admin_invitation(text),
  public.stage_hr_admin_registration(uuid, text, text, text, text, text, text),
  public.complete_hr_admin_registration() from public, anon, authenticated, service_role;
grant execute on function public.issue_hr_admin_invitation(text, uuid, text),
  public.read_hr_admin_invitation(text),
  public.stage_hr_admin_registration(uuid, text, text, text, text, text, text) to service_role;

commit;
