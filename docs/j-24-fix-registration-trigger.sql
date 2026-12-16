-- Apply to a Supabase project where J-24 was already installed.
-- Updates the Auth trigger to use the existing organization and profile schema.
begin;

create or replace function public.complete_hr_admin_registration()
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
drop trigger if exists complete_hr_admin_registration on auth.users;
create constraint trigger complete_hr_admin_registration
  after insert on auth.users
  deferrable initially deferred
  for each row
  when (new.raw_user_meta_data -> 'juant_hr_onboarding' = 'true'::jsonb)
  execute function public.complete_hr_admin_registration();

revoke execute on function public.complete_hr_admin_registration()
  from public, anon, authenticated, service_role;

commit;
