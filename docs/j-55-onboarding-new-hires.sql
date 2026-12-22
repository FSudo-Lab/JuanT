-- J-55 - New hire onboarding from hired candidates.
--
-- Apply after J-11, J-23, J-52, J-53 and J-54. Safe to run more than once. No rows are deleted.
-- Written after a read-only inspection of the live JUANT-DEV tables. The existing J-23 functions
-- (issue_employee_invitation, read_employee_invitation, redeem_employee_invitation) are NOT
-- changed; J-55 only adds columns and new functions around them.
--
-- * Recruitment -> Onboarding: marking a candidate Hired creates their Onboarding row (Not started)
--   in the same transaction, copying name, personal email, role and department.
-- * Onboarding rows cannot be set to Completed with the generic status function; they are completed
--   by complete_onboarding_hire, which creates the employee record, saves both emails and the
--   schedule, and creates the J-23 invitation in one transaction.
-- * The invitation is sent to the personal email (delivery_email) while the account it creates uses
--   the company email (employee_invitations.email), so the existing sign-up and login flow is unchanged.

-- 1. Columns -------------------------------------------------------------------------------------

alter table public.employee_invitations add column if not exists delivery_email text;
alter table public.workspace_staff_details add column if not exists company_email text;
alter table public.workspace_staff_details add column if not exists personal_email text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'employee_invitations_delivery_email_format' and conrelid = 'public.employee_invitations'::regclass) then
    alter table public.employee_invitations add constraint employee_invitations_delivery_email_format
      check (delivery_email is null or (char_length(delivery_email) <= 254 and delivery_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'workspace_staff_details_company_email_format' and conrelid = 'public.workspace_staff_details'::regclass) then
    alter table public.workspace_staff_details add constraint workspace_staff_details_company_email_format
      check (company_email is null or (company_email = lower(btrim(company_email)) and char_length(company_email) <= 254
        and company_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'workspace_staff_details_personal_email_format' and conrelid = 'public.workspace_staff_details'::regclass) then
    alter table public.workspace_staff_details add constraint workspace_staff_details_personal_email_format
      check (personal_email is null or (personal_email = lower(btrim(personal_email)) and char_length(personal_email) <= 254
        and personal_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'));
  end if;
end;
$$;

create unique index if not exists workspace_staff_details_org_company_email_key
  on public.workspace_staff_details (organization_id, company_email) where company_email is not null;

-- 2. Shared list status function: Hired hand-off and Completed guard ------------------------------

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
  v_fields jsonb;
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
  if p_list_key = 'onboarding' and btrim(p_to) = 'Completed' then
    raise exception using errcode = '22023', message = 'Complete onboarding with the employee details form.';
  end if;

  select i.status, i.status_changed_by, i.fields into v_status, v_changed_by, v_fields from public.hr_list_items as i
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

  -- J-55: a hired candidate moves to Onboarding. The recruitment row ID is the submission ID, so a
  -- repeated hand-off never creates a second onboarding row.
  if p_list_key = 'recruitment' and btrim(p_to) = 'Hired' then
    insert into public.hr_list_items (organization_id, list_key, status, fields, submission_id, created_by, status_dates)
    values (
      p_organization_id, 'onboarding', 'Not started',
      jsonb_strip_nulls(jsonb_build_object(
        'hire', v_fields ->> 'candidate',
        'personalEmail', v_fields ->> 'personalEmail',
        'role', v_fields ->> 'role',
        'department', v_fields ->> 'department',
        'recruitmentItemId', p_item_id::text
      )),
      p_item_id, auth.uid(), jsonb_build_object('Not started', now())
    )
    on conflict (organization_id, submission_id) do nothing;
  end if;
  return btrim(p_to);
end;
$$;

-- 3. Complete onboarding -------------------------------------------------------------------------

-- Creates the employee record for an In progress new hire and returns who to email. Raises 23505 with
-- hint 'employee_number' or 'company_email' when either is already used in the workspace.
create or replace function public.complete_onboarding_hire(
  p_organization_id uuid, p_item_id uuid, p_employee_number text, p_company_email text,
  p_weekdays integer[], p_start time, p_end time, p_hash text
)
returns table (employee_id uuid, send_to text, login_email text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_item public.hr_list_items%rowtype;
  v_number text := btrim(p_employee_number);
  v_company text := lower(btrim(p_company_email));
  v_personal text;
  v_name text;
  v_role text;
  v_department uuid;
  v_employee uuid;
  v_day integer;
begin
  perform 1 from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = auth.uid()
    and m.state = 'Active' and m.workspace_role = 'HR'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active HR access is required.';
  end if;

  select * into v_item from public.hr_list_items as i
  where i.organization_id = p_organization_id and i.id = p_item_id and i.list_key = 'onboarding'
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'The new hire is outside this workspace.';
  end if;
  if v_item.status <> 'In progress' then
    raise exception using errcode = '40001', message = 'Only new hires in progress can be completed. Refresh and try again.';
  end if;

  v_name := btrim(v_item.fields ->> 'hire');
  v_role := btrim(v_item.fields ->> 'role');
  v_personal := lower(btrim(v_item.fields ->> 'personalEmail'));
  if v_name is null or v_name = '' or v_role is null or v_role = '' or v_personal is null
     or v_personal !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception using errcode = '22023', message = 'This new hire is missing a name, role or personal email from Recruitment.';
  end if;
  if (v_item.fields ->> 'department') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select d.id into v_department from public.departments as d
    where d.organization_id = p_organization_id and d.id = (v_item.fields ->> 'department')::uuid;
  end if;

  if v_number is null or char_length(v_number) not between 1 and 64 then
    raise exception using errcode = '22023', message = 'Enter the employee number.', hint = 'employee_number';
  end if;
  if v_company is null or char_length(v_company) > 254 or v_company like '%@juant.demo'
     or v_company !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception using errcode = '22023', message = 'Enter a valid company email.', hint = 'company_email';
  end if;
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then
    raise exception using errcode = '22023', message = 'The invitation could not be prepared.';
  end if;
  if coalesce(cardinality(p_weekdays), 0) > 0 then
    if p_start is null or p_end is null or p_start = p_end
       or exists (select 1 from unnest(p_weekdays) as w(day) where day is null or day not between 1 and 7) then
      raise exception using errcode = '22023', message = 'Choose work days and two different shift times.', hint = 'schedule';
    end if;
  end if;

  -- The company email becomes the login email, so it must not belong to anyone in this workspace.
  if exists (select 1 from public.employee_invitations as i where i.organization_id = p_organization_id and lower(i.email) = v_company)
     or exists (select 1 from public.workspace_staff_details as s where s.organization_id = p_organization_id and s.company_email = v_company)
     or exists (
       select 1 from public.organization_memberships as m
       join auth.users as u on u.id = m.user_id
       where m.organization_id = p_organization_id and lower(u.email) = v_company
     ) then
    raise exception using errcode = '23505', message = 'This company email is already used in the workspace.', hint = 'company_email';
  end if;

  begin
    insert into public.employees (organization_id, employee_number, department_id)
    values (p_organization_id, v_number, v_department)
    returning id into v_employee;
  exception when unique_violation then
    raise exception using errcode = '23505', message = 'This employee number is already used in the workspace.', hint = 'employee_number';
  end;

  insert into public.workspace_staff_details (organization_id, employee_id, full_name, "position", company_email, personal_email)
  values (p_organization_id, v_employee, left(v_name, 150), left(v_role, 150), v_company, v_personal);

  if coalesce(cardinality(p_weekdays), 0) > 0 then
    foreach v_day in array (select array_agg(distinct day) from unnest(p_weekdays) as w(day)) loop
      insert into public.workspace_employee_shifts (organization_id, employee_id, weekday, starts_at, ends_at)
      values (p_organization_id, v_employee, v_day, p_start, p_end);
    end loop;
  end if;

  begin
    insert into public.employee_invitations (organization_id, employee_id, email, delivery_email, token_hash, expires_at)
    values (p_organization_id, v_employee, v_company, v_personal, p_hash, clock_timestamp() + interval '48 hours');
  exception when unique_violation then
    raise exception using errcode = '23505', message = 'This company email is already used in the workspace.', hint = 'company_email';
  end;

  update public.hr_list_items as i
  set status = 'Completed', status_changed_by = auth.uid(), status_changed_at = now(),
      status_dates = case when i.status_dates ? 'Completed' then i.status_dates
                          else i.status_dates || jsonb_build_object('Completed', now()) end,
      fields = i.fields || jsonb_build_object('employeeId', v_employee::text)
  where i.organization_id = p_organization_id and i.id = p_item_id;

  return query select v_employee, v_personal, v_company;
end;
$$;

-- 4. Resend: refresh the J-23 invitation and send it to the delivery (personal) email ----------------

create or replace function public.resend_employee_invitation(p_organization_id uuid, p_employee_id uuid, p_hash text)
returns table (send_to text, login_email text)
language plpgsql security definer
set search_path = ''
as $$
declare
  v_login text;
begin
  -- The existing J-23 function checks HR access, a pending invitation and the token format.
  v_login := public.issue_employee_invitation(p_organization_id, p_employee_id, null, null, null, p_hash);
  return query
  select coalesce(i.delivery_email, i.email), i.email
  from public.employee_invitations as i
  where i.organization_id = p_organization_id and i.employee_id = p_employee_id and lower(i.email) = lower(v_login);
end;
$$;

revoke all on function public.set_hr_list_item_status(uuid, text, uuid, text, text) from public, anon, authenticated, service_role;
revoke all on function public.complete_onboarding_hire(uuid, uuid, text, text, integer[], time, time, text) from public, anon, authenticated, service_role;
revoke all on function public.resend_employee_invitation(uuid, uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.set_hr_list_item_status(uuid, text, uuid, text, text) to authenticated;
grant execute on function public.complete_onboarding_hire(uuid, uuid, text, text, integer[], time, time, text) to authenticated;
grant execute on function public.resend_employee_invitation(uuid, uuid, text) to authenticated;

notify pgrst, 'reload schema';
