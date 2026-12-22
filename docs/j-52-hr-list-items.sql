-- J-52 - Shared HR list storage for Recruitment, Onboarding and Offboarding & Clearance.
--
-- Prerequisites: public.organizations (id) and public.organization_memberships
-- (organization_id, user_id, state, workspace_role), as used by J-11.
-- Safe to run more than once. Review and apply in the designated environment only.
--
-- Each row belongs to one workspace (organization_id) and one list (list_key). Page-specific
-- values (name, role, dates...) are stored in `fields`; the page settings in
-- src/features/hr/lists/config.ts decide which fields, statuses and status moves exist.
-- Only active HR members of the same workspace can read rows (RLS). App roles cannot write
-- the table directly: adds and status changes go through the two functions below, which
-- check active HR membership with auth.uid().

create table if not exists public.hr_list_items (
  organization_id uuid not null references public.organizations (id),
  id uuid not null default gen_random_uuid(),
  list_key text not null check (list_key in ('recruitment', 'onboarding', 'offboarding')),
  status text not null check (char_length(btrim(status)) between 1 and 60),
  fields jsonb not null default '{}'::jsonb
    check (jsonb_typeof(fields) = 'object' and octet_length(fields::text) <= 8000),
  submission_id uuid not null,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  status_changed_by uuid,
  status_changed_at timestamptz,
  primary key (organization_id, id),
  unique (organization_id, submission_id)
);

create index if not exists hr_list_items_list_idx
  on public.hr_list_items (organization_id, list_key, created_at desc);

alter table public.hr_list_items enable row level security;
revoke all on public.hr_list_items from public, anon, authenticated;
grant select on public.hr_list_items to authenticated;

drop policy if exists "Active HR reads workspace list items" on public.hr_list_items;
create policy "Active HR reads workspace list items" on public.hr_list_items for select to authenticated
using (
  exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = hr_list_items.organization_id and m.user_id = (select auth.uid())
      and m.state = 'Active' and m.workspace_role = 'HR'
  )
);

-- Add a row. A repeated submission ID returns the original row instead of adding a duplicate.
create or replace function public.add_hr_list_item(
  p_organization_id uuid, p_list_key text, p_status text, p_fields jsonb, p_submission_id uuid
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform 1 from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = auth.uid()
    and m.state = 'Active' and m.workspace_role = 'HR'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active HR access is required.';
  end if;
  if p_submission_id is null or p_list_key is null or p_status is null or p_fields is null then
    raise exception using errcode = '22023', message = 'The list item is incomplete.';
  end if;

  insert into public.hr_list_items (organization_id, list_key, status, fields, submission_id, created_by)
  values (p_organization_id, p_list_key, btrim(p_status), p_fields, p_submission_id, auth.uid())
  on conflict (organization_id, submission_id) do nothing
  returning id into v_id;

  if v_id is null then
    select i.id into v_id from public.hr_list_items as i
    where i.organization_id = p_organization_id and i.submission_id = p_submission_id
      and i.list_key = p_list_key;
    if v_id is null then
      raise exception using errcode = '22023', message = 'This submission ID belongs to another list.';
    end if;
  end if;
  return v_id;
end;
$$;

-- Change a row's status. p_from must match the saved status, so a stale page cannot overwrite
-- a newer change. Repeating a change that was already saved succeeds without another update.
-- Which moves are allowed per page is checked by the server action from the page settings.
create or replace function public.set_hr_list_item_status(
  p_organization_id uuid, p_list_key text, p_item_id uuid, p_from text, p_to text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  v_status text;
  v_changed_by uuid;
begin
  perform 1 from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = auth.uid()
    and m.state = 'Active' and m.workspace_role = 'HR'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active HR access is required.';
  end if;
  if p_to is null or char_length(btrim(p_to)) not between 1 and 60 then
    raise exception using errcode = '22023', message = 'Choose a valid status.';
  end if;

  select i.status, i.status_changed_by into v_status, v_changed_by from public.hr_list_items as i
  where i.organization_id = p_organization_id and i.id = p_item_id and i.list_key = p_list_key
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'The list item is outside this workspace.';
  end if;

  if v_status = btrim(p_to) and v_changed_by = auth.uid() then
    return v_status;
  end if;
  if v_status is distinct from p_from then
    raise exception using errcode = '40001', message = 'The status changed. Refresh and try again.';
  end if;

  update public.hr_list_items as i
  set status = btrim(p_to), status_changed_by = auth.uid(), status_changed_at = now()
  where i.organization_id = p_organization_id and i.id = p_item_id;
  return btrim(p_to);
end;
$$;

revoke all on function public.add_hr_list_item(uuid, text, text, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.set_hr_list_item_status(uuid, text, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.add_hr_list_item(uuid, text, text, jsonb, uuid) to authenticated;
grant execute on function public.set_hr_list_item_status(uuid, text, uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
