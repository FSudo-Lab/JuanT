-- J-53 - Department setup for HR.
--
-- Extends the existing public.departments foundation table so HR can manage the workspace's own
-- departments. Written against the live JUANT-DEV definition, inspected read-only before applying:
--   * departments_name_check: name is trimmed and not empty
--   * departments_state_check: state is 'Active' or 'Archived'
--   * departments_org_name_ci_key: unique (organization_id, lower(name))
--   * departments_touch trigger (juant_foundation_touch) on insert and update
--   * RLS enabled, no policies, no grants for app roles
-- Those foundation rules are kept unchanged. The app shows the 'Archived' state as "Inactive".
-- Safe to run more than once. No rows are deleted or modified.
--
-- * Adds optional head_name (text) and headcount (whole number, 0 or more).
-- * Active members of the workspace can read its departments (dropdowns need them). Only active HR
--   can add, edit, deactivate or reactivate, through the functions below. App roles cannot write the
--   table directly. There is no delete, so records keep their department.

alter table public.departments add column if not exists head_name text;
alter table public.departments add column if not exists headcount integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'departments_name_length' and conrelid = 'public.departments'::regclass) then
    alter table public.departments add constraint departments_name_length check (char_length(name) <= 100) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'departments_head_name_length' and conrelid = 'public.departments'::regclass) then
    alter table public.departments add constraint departments_head_name_length
      check (head_name is null or (head_name = btrim(head_name) and char_length(head_name) between 1 and 150));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'departments_headcount_range' and conrelid = 'public.departments'::regclass) then
    alter table public.departments add constraint departments_headcount_range
      check (headcount is null or headcount between 0 and 1000000);
  end if;
end;
$$;

alter table public.departments enable row level security;
revoke insert, update, delete, truncate on public.departments from anon, authenticated;
grant select on public.departments to authenticated;

drop policy if exists "Active members read workspace departments" on public.departments;
create policy "Active members read workspace departments" on public.departments for select to authenticated
using (
  exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = departments.organization_id and m.user_id = (select auth.uid())
      and m.state = 'Active' and m.workspace_role in ('Employee', 'HR')
  )
);

create or replace function public.require_department_hr(p_organization_id uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = auth.uid()
    and m.state = 'Active' and m.workspace_role = 'HR'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active HR access is required.';
  end if;
end;
$$;

-- Make sure an update moved row_version forward. The foundation touch trigger normally does this;
-- the fallback only runs if it did not, so stale pages are always detected.
create or replace function public.ensure_department_version(p_organization_id uuid, p_department_id uuid, p_previous bigint)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.departments as d set row_version = p_previous + 1
  where d.organization_id = p_organization_id and d.id = p_department_id and d.row_version <= p_previous;
end;
$$;

-- Add (p_department_id null) or edit a department. Edits pass the row_version the page showed, so a
-- stale page cannot overwrite a newer change. A duplicate name raises 23505 from the foundation index.
create or replace function public.save_department(
  p_organization_id uuid, p_department_id uuid, p_name text, p_head_name text, p_headcount integer,
  p_expected_version bigint
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text := btrim(p_name);
  v_head text := nullif(btrim(p_head_name), '');
  v_version bigint;
begin
  perform public.require_department_hr(p_organization_id);
  if v_name is null or char_length(v_name) not between 1 and 100
    or (v_head is not null and char_length(v_head) > 150)
    or (p_headcount is not null and p_headcount not between 0 and 1000000) then
    raise exception using errcode = '22023', message = 'Check the department details.';
  end if;

  if p_department_id is null then
    insert into public.departments (organization_id, name, head_name, headcount, state)
    values (p_organization_id, v_name, v_head, p_headcount, 'Active')
    returning id into v_id;
    return v_id;
  end if;

  select d.row_version into v_version from public.departments as d
  where d.organization_id = p_organization_id and d.id = p_department_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'The department is outside this workspace.';
  end if;
  if v_version is distinct from p_expected_version then
    raise exception using errcode = '40001', message = 'The department changed. Refresh and try again.';
  end if;

  update public.departments as d
  set name = v_name, head_name = v_head, headcount = p_headcount
  where d.organization_id = p_organization_id and d.id = p_department_id;
  perform public.ensure_department_version(p_organization_id, p_department_id, v_version);
  return p_department_id;
end;
$$;

-- Deactivate (stored as 'Archived') or reactivate. p_state uses the app's words: 'Active' or
-- 'Inactive'. Setting the state it already has succeeds without another update.
create or replace function public.set_department_state(
  p_organization_id uuid, p_department_id uuid, p_state text, p_expected_version bigint
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_target text;
  v_state text;
  v_version bigint;
begin
  perform public.require_department_hr(p_organization_id);
  v_target := case p_state when 'Active' then 'Active' when 'Inactive' then 'Archived' end;
  if v_target is null then
    raise exception using errcode = '22023', message = 'Choose Active or Inactive.';
  end if;

  select d.state, d.row_version into v_state, v_version from public.departments as d
  where d.organization_id = p_organization_id and d.id = p_department_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'The department is outside this workspace.';
  end if;
  if v_state = v_target then
    return p_state;
  end if;
  if v_version is distinct from p_expected_version then
    raise exception using errcode = '40001', message = 'The department changed. Refresh and try again.';
  end if;

  update public.departments as d set state = v_target
  where d.organization_id = p_organization_id and d.id = p_department_id;
  perform public.ensure_department_version(p_organization_id, p_department_id, v_version);
  return p_state;
end;
$$;

revoke all on function public.require_department_hr(uuid) from public, anon, authenticated, service_role;
revoke all on function public.ensure_department_version(uuid, uuid, bigint) from public, anon, authenticated, service_role;
revoke all on function public.save_department(uuid, uuid, text, text, integer, bigint) from public, anon, authenticated, service_role;
revoke all on function public.set_department_state(uuid, uuid, text, bigint) from public, anon, authenticated, service_role;
grant execute on function public.save_department(uuid, uuid, text, text, integer, bigint) to authenticated;
grant execute on function public.set_department_state(uuid, uuid, text, bigint) to authenticated;

notify pgrst, 'reload schema';
