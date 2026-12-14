-- Apply after j-11-workspace-data.sql.
begin;

create or replace function public.save_workspace_shifts(
  p_organization_id uuid, p_employee_id uuid, p_weekdays integer[], p_start time, p_end time
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  day integer;
begin
  if p_weekdays is null or cardinality(p_weekdays) not between 1 and 7
    or p_start is null or p_end is null then
    raise exception using errcode = '22023', message = 'Choose working days and shift hours.';
  end if;

  -- Reuse the single-day checks and writes in one transaction.
  for day in select distinct weekday from unnest(p_weekdays) as selected(weekday) order by weekday
  loop
    perform public.save_workspace_shift(p_organization_id, p_employee_id, day, p_start, p_end);
  end loop;
end;
$$;

revoke all on function public.save_workspace_shifts(uuid, uuid, integer[], time, time)
  from public, anon, authenticated, service_role;
grant execute on function public.save_workspace_shifts(uuid, uuid, integer[], time, time) to authenticated;

commit;
