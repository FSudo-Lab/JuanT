-- Apply after j-23-employee-invitations.sql.
begin;

create or replace function public.read_employee_account_access(p_org uuid, p_employees uuid[])
returns table (employee_id uuid, account_access text)
language sql stable security definer set search_path = ''
as $$
  select e.id, case
    when m.state = 'Active' then 'Active'
    when m.user_id is not null then 'Inactive'
    when i.employee_id is not null then 'Pending activation'
    else 'No account'
  end
  from public.employees e
  left join public.organization_memberships m
    on (m.organization_id, m.user_id) = (e.organization_id, e.membership_user_id)
  left join public.employee_invitations i
    on (i.organization_id, i.employee_id) = (e.organization_id, e.id)
    and i.redeemed_by is null
  where e.organization_id = p_org and e.id = any(p_employees)
    and exists (
      select 1 from public.organization_memberships hr where hr.organization_id = p_org
        and hr.user_id = auth.uid() and hr.workspace_role = 'HR' and hr.state = 'Active'
    );
$$;

revoke all on function public.read_employee_account_access(uuid, uuid[]) from public, anon, authenticated, service_role;
grant execute on function public.read_employee_account_access(uuid, uuid[]) to authenticated;

commit;
