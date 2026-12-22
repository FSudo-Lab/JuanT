-- J-54 - Save the date each status is first reached on the shared HR lists.
--
-- Prerequisite: docs/j-52-hr-list-items.sql. Safe to run more than once. Review and apply in the
-- designated environment only. No rows are deleted.
--
-- status_dates is a JSON object of status -> timestamp, set the first time a row reaches that
-- status (for example {"Screening": "...", "Hired": "..."}). Recruitment uses the Hired date for
-- time to hire; Onboarding (J-55) uses the dates a new hire entered and completed onboarding.
-- The two J-52 functions keep the same signatures and access checks; they now also record the date.

alter table public.hr_list_items
  add column if not exists status_dates jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hr_list_items_status_dates_object' and conrelid = 'public.hr_list_items'::regclass) then
    alter table public.hr_list_items add constraint hr_list_items_status_dates_object
      check (jsonb_typeof(status_dates) = 'object');
  end if;
end;
$$;

-- Existing rows: record their current status at the time it was last set.
update public.hr_list_items
set status_dates = jsonb_build_object(status, coalesce(status_changed_at, created_at))
where status_dates = '{}'::jsonb;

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

  insert into public.hr_list_items (organization_id, list_key, status, fields, submission_id, created_by, status_dates)
  values (p_organization_id, p_list_key, btrim(p_status), p_fields, p_submission_id, auth.uid(),
    jsonb_build_object(btrim(p_status), now()))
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
  set status = btrim(p_to), status_changed_by = auth.uid(), status_changed_at = now(),
      status_dates = case when i.status_dates ? btrim(p_to) then i.status_dates
                          else i.status_dates || jsonb_build_object(btrim(p_to), now()) end
  where i.organization_id = p_organization_id and i.id = p_item_id;
  return btrim(p_to);
end;
$$;

revoke all on function public.add_hr_list_item(uuid, text, text, jsonb, uuid) from public, anon, authenticated, service_role;
revoke all on function public.set_hr_list_item_status(uuid, text, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.add_hr_list_item(uuid, text, text, jsonb, uuid) to authenticated;
grant execute on function public.set_hr_list_item_status(uuid, text, uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
