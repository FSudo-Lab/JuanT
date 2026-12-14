-- Apply to the authorized Supabase QA environment before enabling J-23.
-- Requires the existing workspace tables and J-11 workspace_staff_details.
begin;

create table public.employee_invitations (
  organization_id uuid not null,
  employee_id uuid not null,
  email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  redeemed_by uuid references auth.users(id),
  primary key (organization_id, employee_id),
  unique (organization_id, email),
  foreign key (organization_id, employee_id) references public.employees(organization_id, id)
);

create table public.employee_registration_attempts (
  user_id uuid primary key,
  token_hash text not null,
  expires_at timestamptz not null default (statement_timestamp() + interval '5 minutes')
);

alter table public.employee_invitations enable row level security;
alter table public.employee_registration_attempts enable row level security;
revoke all on public.employee_invitations, public.employee_registration_attempts from public, anon, authenticated, service_role;
grant select (token_hash, redeemed_by) on public.employee_invitations to service_role;
grant select (user_id), delete on public.employee_registration_attempts to service_role;

create function public.issue_employee_invitation(
  p_org uuid, p_employee uuid, p_number text, p_name text, p_email text, p_hash text
)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  employee uuid := p_employee;
  recipient text := lower(btrim(p_email));
begin
  perform 1 from public.organization_memberships
  where organization_id = p_org and user_id = auth.uid() and workspace_role = 'HR' and state = 'Active'
  for share;
  if not found then raise exception using errcode = '42501', message = 'Active workspace HR membership required.'; end if;

  if employee is null then
    if p_name is null or char_length(btrim(p_name)) not between 1 and 150
       or p_number is null or char_length(btrim(p_number)) not between 1 and 64 then
      raise exception using errcode = '22023', message = 'Employee name and number are required.';
    end if;
    insert into public.employees (organization_id, employee_number)
    values (p_org, btrim(p_number)) returning id into employee;
    insert into public.workspace_staff_details (organization_id, employee_id, full_name)
    values (p_org, employee, btrim(p_name));
  else
    select email into recipient from public.employee_invitations
    where organization_id = p_org and employee_id = employee;
  end if;

  if recipient is null or char_length(recipient) > 254
     or recipient !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' or recipient like '%@juant.demo'
     or p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'A valid invitation email is required.';
  end if;

  perform 1 from public.employees
  where organization_id = p_org and id = employee and membership_user_id is null for update;
  if not found then raise exception using errcode = '22023', message = 'Employee is unavailable for activation.'; end if;

  insert into public.employee_invitations (organization_id, employee_id, email, token_hash, expires_at)
  values (p_org, employee, recipient, p_hash, clock_timestamp() + interval '48 hours')
  on conflict (organization_id, employee_id) do update
    set token_hash = excluded.token_hash, expires_at = excluded.expires_at
    where employee_invitations.redeemed_by is null;
  if not found then raise exception using errcode = '22023', message = 'Invitation was already redeemed.'; end if;
  return recipient;
end;
$$;

create function public.list_pending_employee_invitations(p_org uuid, p_employees uuid[])
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select i.employee_id from public.employee_invitations i
  join public.employees e on (e.organization_id, e.id) = (i.organization_id, i.employee_id)
  where i.organization_id = p_org and i.employee_id = any(p_employees)
    and i.redeemed_by is null and e.membership_user_id is null
    and exists (
      select 1 from public.organization_memberships m where m.organization_id = p_org
        and m.user_id = auth.uid() and m.workspace_role = 'HR' and m.state = 'Active'
    );
$$;

create function public.read_employee_invitation(p_hash text)
returns table (status text, email text, employee_name text, company text, existing_account boolean)
language sql stable security definer set search_path = ''
as $$
  select case
    when i.redeemed_by is not null or e.membership_user_id is not null then 'used'
    when i.expires_at <= statement_timestamp() then 'expired'
    else 'ready'
  end, i.email, coalesce(d.full_name, e.employee_number::text), o.name::text,
  exists (select 1 from auth.users as u where lower(u.email) = i.email)
  from public.employee_invitations i
  join public.employees e on (e.organization_id, e.id) = (i.organization_id, i.employee_id)
  join public.organizations o on o.id = i.organization_id
  left join public.workspace_staff_details d on (d.organization_id, d.employee_id) = (i.organization_id, i.employee_id)
  where i.token_hash = p_hash;
$$;

create function public.redeem_employee_invitation(p_hash text, p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  invite public.employee_invitations%rowtype;
begin
  select * into invite from public.employee_invitations where token_hash = p_hash;
  if not found then raise exception using errcode = '22023', message = 'Invalid invitation.'; end if;

  perform 1 from public.employees
  where (organization_id, id) = (invite.organization_id, invite.employee_id) and membership_user_id is null
  for update;
  if not found then raise exception using errcode = '22023', message = 'Employee already linked.'; end if;

  select * into invite from public.employee_invitations where token_hash = p_hash for update;
  if not found or invite.redeemed_by is not null or invite.expires_at <= clock_timestamp()
    or not exists (select 1 from auth.users u where id = p_user and lower(u.email) = invite.email and email_confirmed_at is not null) then
    raise exception using errcode = '22023', message = 'Invitation cannot be redeemed.';
  end if;

  insert into public.user_profiles (user_id) values (p_user) on conflict (user_id) do nothing;
  insert into public.organization_memberships (organization_id, user_id, workspace_role, state)
  values (invite.organization_id, p_user, 'Employee', 'Active')
  on conflict (organization_id, user_id) do nothing;

  perform 1 from public.organization_memberships
  where organization_id = invite.organization_id and user_id = p_user and state = 'Active' for update;
  if not found then raise exception using errcode = '42501', message = 'Workspace membership is inactive.'; end if;

  if exists (
    select 1 from public.employees
    where organization_id = invite.organization_id and membership_user_id = p_user and id <> invite.employee_id
  ) then
    raise exception using errcode = '23505', message = 'Account is already linked to another employee.';
  end if;

  update public.employees set membership_user_id = p_user
  where (organization_id, id) = (invite.organization_id, invite.employee_id);
  update public.employee_invitations set redeemed_by = p_user where token_hash = p_hash;
end;
$$;

create function public.stage_employee_registration(p_hash text, p_user uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.read_employee_invitation(p_hash) where status = 'ready' and not existing_account) then
    raise exception using errcode = '22023', message = 'Invitation cannot be staged.';
  end if;
  delete from public.employee_registration_attempts where expires_at <= statement_timestamp();
  insert into public.employee_registration_attempts (user_id, token_hash) values (p_user, p_hash);
end;
$$;

create function public.complete_employee_registration()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  digest text;
begin
  delete from public.employee_registration_attempts
  where user_id = new.id and expires_at > clock_timestamp()
  returning token_hash into digest;
  if not found then raise exception using errcode = '22023', message = 'Registration attempt expired.'; end if;
  perform public.redeem_employee_invitation(digest, new.id);
  return new;
end;
$$;

create constraint trigger complete_employee_registration
after insert on auth.users deferrable initially deferred for each row
when (new.raw_user_meta_data -> 'juant_employee_onboarding' = 'true'::jsonb)
execute function public.complete_employee_registration();

revoke all on function public.issue_employee_invitation(uuid, uuid, text, text, text, text)
from public, anon, authenticated, service_role;
grant execute on function public.issue_employee_invitation(uuid, uuid, text, text, text, text) to authenticated;
revoke all on function public.list_pending_employee_invitations(uuid, uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.list_pending_employee_invitations(uuid, uuid[]) to authenticated;

revoke all on function public.read_employee_invitation(text), public.redeem_employee_invitation(text, uuid),
public.stage_employee_registration(text, uuid), public.complete_employee_registration()
from public, anon, authenticated, service_role;
grant execute on function public.read_employee_invitation(text), public.redeem_employee_invitation(text, uuid),
public.stage_employee_registration(text, uuid) to service_role;

commit;
