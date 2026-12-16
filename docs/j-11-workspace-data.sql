-- J-11 review draft for the authorized JUANT environment.
-- Retains the earlier attendance table and Time In RPC to preserve existing records.
-- Requires the existing company, employee, department, and workspace membership foundation.
begin;
create table if not exists public.qa_attendance_records (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  employee_user_id uuid not null,
  clock_in_at timestamptz not null,
  clock_out_at timestamptz,
  check (clock_out_at is null or clock_out_at > clock_in_at),
  foreign key (organization_id, employee_user_id)
    references public.organization_memberships (organization_id, user_id),
  unique (organization_id, employee_user_id, clock_in_at)
);

create unique index if not exists qa_attendance_one_open
  on public.qa_attendance_records (organization_id, employee_user_id)
  where clock_out_at is null;

alter table public.qa_attendance_records enable row level security;
revoke all on public.qa_attendance_records from public, anon, authenticated, service_role;
grant select on public.qa_attendance_records to authenticated;

drop policy if exists "Employee reads own QA attendance" on public.qa_attendance_records;
drop policy if exists "Member reads own QA attendance" on public.qa_attendance_records;

create policy "Member reads own QA attendance"
  on public.qa_attendance_records for select to authenticated
  using (
    employee_user_id = (select auth.uid())
    and exists (
      select 1 from public.organization_memberships m
      where m.organization_id = qa_attendance_records.organization_id
        and m.user_id = (select auth.uid())
        and m.state = 'Active'
        and m.workspace_role in ('Employee', 'HR')
    )
  );

create or replace function public.qa_clock_in(p_organization_id uuid default null)
returns table (attendance_id uuid, clock_in_at timestamptz, already_clocked_in boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_org_id uuid;
  v_id uuid;
  v_clock_in timestamptz;
  v_already boolean;
begin
  if v_user_id is null then
    raise exception using errcode = '42501', message = 'Sign in before timing in.';
  end if;

  begin
    select m.organization_id into strict v_org_id
    from public.organization_memberships m
    where m.user_id = v_user_id
      and m.state = 'Active'
      and m.workspace_role in ('Employee', 'HR')
      and (p_organization_id is null or m.organization_id = p_organization_id)
    for share;
  exception
    when no_data_found then
      raise exception using errcode = '42501', message = 'An active Employee or HR membership is required.';
    when too_many_rows then
      raise exception using errcode = '22023', message = 'Select which workspace to time in to.';
  end;

  insert into public.qa_attendance_records as a
    (organization_id, employee_user_id, clock_in_at)
  values (v_org_id, v_user_id, statement_timestamp())
  on conflict (organization_id, employee_user_id)
    where clock_out_at is null do nothing
  returning a.id, a.clock_in_at into v_id, v_clock_in;

  v_already := not found;

  if v_already then
    select a.id, a.clock_in_at into v_id, v_clock_in
    from public.qa_attendance_records a
    where a.organization_id = v_org_id
      and a.employee_user_id = v_user_id
      and a.clock_out_at is null;

    if not found then
      raise exception using errcode = '40001', message = 'Attendance changed. Retry Time In.';
    end if;
  end if;

  return query select v_id, v_clock_in, v_already;
end;
$$;

revoke all on function public.qa_clock_in(uuid) from public, anon, authenticated, service_role;
grant execute on function public.qa_clock_in(uuid) to authenticated;


create table if not exists public.workspace_staff_details (
  organization_id uuid not null,
  employee_id uuid not null,
  full_name text check (char_length(btrim(full_name)) between 1 and 150),
  position text check (char_length(btrim(position)) between 1 and 150),
  manager_employee_id uuid,
  primary key (organization_id, employee_id),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id),
  foreign key (organization_id, manager_employee_id) references public.employees (organization_id, id),
  check (manager_employee_id is distinct from employee_id)
);

create table if not exists public.workspace_employee_shifts (
  organization_id uuid not null,
  employee_id uuid not null,
  weekday smallint not null check (weekday between 1 and 7),
  starts_at time not null,
  ends_at time not null,
  primary key (organization_id, employee_id, weekday),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id),
  check (starts_at <> ends_at and starts_at < time '24:00' and ends_at < time '24:00'),
  check (extract(second from starts_at) = 0 and extract(second from ends_at) = 0)
);

create table if not exists public.workspace_pay_dates (
  organization_id uuid not null references public.organizations (id),
  pay_date date not null,
  primary key (organization_id, pay_date)
);

alter table public.workspace_staff_details enable row level security;
alter table public.workspace_employee_shifts enable row level security;
alter table public.workspace_pay_dates enable row level security;
revoke all on public.workspace_staff_details, public.workspace_employee_shifts, public.workspace_pay_dates from public, anon, authenticated;

grant select on public.workspace_pay_dates to authenticated;
drop policy if exists "Members read their workspace pay calendar" on public.workspace_pay_dates;
create policy "Members read their workspace pay calendar" on public.workspace_pay_dates for select to authenticated
using (
  exists (
    select 1 from public.organization_memberships as m
    where m.organization_id = workspace_pay_dates.organization_id and m.user_id = (select auth.uid())
      and m.state = 'Active' and m.workspace_role in ('Employee', 'HR')
  )
);

-- Return the caller's record, or up to 21 company rows for HR (20 plus pagination lookahead).
create or replace function public.read_workspace_staff(
  p_organization_id uuid, p_roster boolean, p_offset integer default 0, p_query text default ''
)
returns table (
  employee_id uuid, employee_number text, full_name text, "position" text, department text,
  workspace_role text, manager text, employment_type text, status text, shifts jsonb
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  viewer_role text;
  needle text := lower(btrim(coalesce(p_query, '')));
begin
  select m.workspace_role into viewer_role from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = actor and m.state = 'Active';
  if viewer_role is null or viewer_role not in ('Employee', 'HR') or (p_roster and viewer_role <> 'HR') then
    raise exception using errcode = '42501', message = 'Workspace access required.';
  end if;

  return query
  select e.id, e.employee_number::text, d.full_name, d.position, dept.name::text,
    m.workspace_role::text, coalesce(manager_details.full_name, supervisor.employee_number::text),
    e.employment_type::text, e.status::text,
    coalesce((
      select jsonb_agg(jsonb_build_object('weekday', s.weekday, 'start', to_char(s.starts_at, 'HH24:MI'),
        'end', to_char(s.ends_at, 'HH24:MI')) order by s.weekday)
      from public.workspace_employee_shifts as s
      where s.organization_id = e.organization_id and s.employee_id = e.id
    ), '[]'::jsonb)
  from public.employees as e
  left join public.workspace_staff_details as d on (d.organization_id, d.employee_id) = (e.organization_id, e.id)
  left join public.departments as dept on (dept.organization_id, dept.id) = (e.organization_id, e.department_id)
  left join public.organization_memberships as m on (m.organization_id, m.user_id) = (e.organization_id, e.membership_user_id)
  left join public.employees as supervisor on (supervisor.organization_id, supervisor.id) = (d.organization_id, d.manager_employee_id)
  left join public.workspace_staff_details as manager_details on (manager_details.organization_id, manager_details.employee_id) = (supervisor.organization_id, supervisor.id)
  where e.organization_id = p_organization_id
    and (p_roster or e.membership_user_id = actor)
    and (needle = '' or strpos(lower(concat_ws(' ',d.full_name,e.employee_number,dept.name,d.position)),needle) > 0)
  order by coalesce(d.full_name, e.employee_number::text), e.id
  limit case when p_roster then 21 else 1 end
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

-- Update one working day. Both times empty removes the assignment for that day.
create or replace function public.save_workspace_shift(
  p_organization_id uuid, p_employee_id uuid, p_weekday integer, p_start time, p_end time
)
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
  perform 1 from public.employees as e
  where e.organization_id = p_organization_id and e.id = p_employee_id
  for update;
  if not found then
    raise exception using errcode = '42501', message = 'Employee is outside this workspace.';
  end if;
  if p_weekday is null or p_weekday not between 1 and 7
    or (p_start is null) <> (p_end is null) or p_start = p_end then
    raise exception using errcode = '22023', message = 'Choose a valid working day and shift.';
  end if;

  if p_start is null then
    delete from public.workspace_employee_shifts as s
    where s.organization_id = p_organization_id and s.employee_id = p_employee_id and s.weekday = p_weekday;
  else
    insert into public.workspace_employee_shifts (organization_id, employee_id, weekday, starts_at, ends_at)
    values (p_organization_id, p_employee_id, p_weekday, p_start, p_end)
    on conflict (organization_id, employee_id, weekday) do update
    set starts_at = excluded.starts_at, ends_at = excluded.ends_at;
  end if;
end;
$$;

-- Match the displayed attendance ID so a late retry never closes a new shift.
create or replace function public.workspace_clock_out(p_organization_id uuid, p_attendance_id uuid)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  perform 1 from public.organization_memberships as m
  where m.organization_id = p_organization_id and m.user_id = actor
    and m.state = 'Active' and m.workspace_role in ('Employee', 'HR')
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active workspace membership required.';
  end if;

  update public.qa_attendance_records as a
  set clock_out_at = greatest(clock_timestamp(), a.clock_in_at + interval '1 microsecond')
  where a.organization_id = p_organization_id and a.employee_user_id = actor
    and a.id = p_attendance_id and a.clock_out_at is null;
  if found then return 'recorded'; end if;

  if exists (
    select 1 from public.qa_attendance_records as a
    where a.organization_id = p_organization_id and a.employee_user_id = actor
      and a.id = p_attendance_id and a.clock_out_at is not null
  ) then return 'already_recorded'; end if;
  return 'unavailable';
end;
$$;

revoke all on function public.read_workspace_staff(uuid, boolean, integer, text) from public, anon, authenticated, service_role;
revoke all on function public.save_workspace_shift(uuid, uuid, integer, time, time) from public, anon, authenticated, service_role;
revoke all on function public.workspace_clock_out(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_workspace_staff(uuid, boolean, integer, text) to authenticated;
grant execute on function public.save_workspace_shift(uuid, uuid, integer, time, time) to authenticated;
grant execute on function public.workspace_clock_out(uuid, uuid) to authenticated;

commit;

