-- J-35 follow-up. Apply in the approved environment after Employee Requests is installed.
begin;

create or replace function public.enforce_leave_advance_notice()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  starts_on date := (new.details->>'start_date')::date;
  today_manila date := (statement_timestamp() at time zone 'Asia/Manila')::date;
begin
  if starts_on is null or starts_on <= today_manila then
    raise exception 'Leave must start tomorrow or later (Philippine time)' using errcode = 'P0038';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_leave_advance_notice on public.employee_requests;
create trigger enforce_leave_advance_notice
  before insert on public.employee_requests
  for each row when (new.request_type = 'leave')
  execute function public.enforce_leave_advance_notice();

revoke all on function public.enforce_leave_advance_notice() from public, anon, authenticated;

commit;
