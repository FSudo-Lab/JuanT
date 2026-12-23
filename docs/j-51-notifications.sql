-- J-51 - Notifications (page, unread count and sending).
--
-- Apply after J-11, J-14/J-03, J-33, J-43 and J-55. Safe to run more than once. No rows are deleted.
--
-- * Stores per-workspace notifications with organization_id and RLS so each active workspace member
--   can only read and mark as read their own notifications.
-- * Provides create_notification so HR actions (and future features) can save an in-app notification
--   and obtain the recipient's work email (company_email with fallback to auth.users.email) in one call.
-- * Provides mark_notifications_read to mark the caller's unread notifications in a workspace as read.
-- * Provides read_employee_request_for_notification so HR decision server actions can inspect the
--   decided request's requester and details without modifying existing J-03/J-33/J-43 functions.

BEGIN;

-- 1. Table and indexes ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  user_id uuid not null,
  category text not null default 'general'
    check (category in ('request_approved', 'request_declined', 'document_requested', 'general')),
  title text not null check (char_length(btrim(title)) between 1 and 200),
  message text not null check (char_length(btrim(message)) between 1 and 2000),
  link text check (
    link is null or (
      char_length(link) <= 500
      and link like '/%'
      and link not like '//%'
    )
  ),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (organization_id, user_id)
    references public.organization_memberships (organization_id, user_id)
    on delete cascade
);

create index if not exists notifications_org_user_created_idx
  on public.notifications (organization_id, user_id, created_at desc, id desc);

create index if not exists notifications_org_user_unread_idx
  on public.notifications (organization_id, user_id)
  where read_at is null;

-- 2. Row Level Security --------------------------------------------------------------------------

alter table public.notifications enable row level security;

revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own
  on public.notifications
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    and exists (
      select 1
      from public.organization_memberships as m
      where m.organization_id = notifications.organization_id
        and m.user_id = (select auth.uid())
        and m.state = 'Active'
    )
  );

-- 3. Controlled write and helper functions -------------------------------------------------------

create or replace function public.create_notification(
  p_organization_id uuid,
  p_user_id uuid,
  p_title text,
  p_message text,
  p_link text default null,
  p_category text default 'general'
)
returns table (notification_id uuid, recipient_email text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_message text := btrim(coalesce(p_message, ''));
  v_link text := nullif(btrim(coalesce(p_link, '')), '');
  v_category text := coalesce(nullif(btrim(p_category), ''), 'general');
  v_id uuid;
  v_email text;
begin
  if v_actor is not null then
    perform 1
    from public.organization_memberships as m
    where m.organization_id = p_organization_id
      and m.user_id = v_actor
      and m.workspace_role = 'HR'
      and m.state = 'Active'
    for share;
    if not found then
      raise exception using errcode = '42501', message = 'Active HR membership is required to send notifications.';
    end if;
  end if;

  perform 1
  from public.organization_memberships as recipient
  where recipient.organization_id = p_organization_id
    and recipient.user_id = p_user_id
    and recipient.state = 'Active'
  for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'Recipient is not an active member of this workspace.';
  end if;

  if char_length(v_title) not between 1 and 200 then
    raise exception using errcode = '22023', message = 'Notification title must be between 1 and 200 characters.';
  end if;

  if char_length(v_message) not between 1 and 2000 then
    raise exception using errcode = '22023', message = 'Notification message must be between 1 and 2000 characters.';
  end if;

  if v_link is not null and (char_length(v_link) > 500 or v_link not like '/%' or v_link like '//%') then
    raise exception using errcode = '22023', message = 'Notification link must be an internal path starting with /.';
  end if;

  if v_category not in ('request_approved', 'request_declined', 'document_requested', 'general') then
    raise exception using errcode = '22023', message = 'Unsupported notification category.';
  end if;

  insert into public.notifications (organization_id, user_id, category, title, message, link)
  values (p_organization_id, p_user_id, v_category, v_title, v_message, v_link)
  returning id into v_id;

  select coalesce(
    (
      select d.company_email
      from public.employees as e
      join public.workspace_staff_details as d
        on (d.organization_id, d.employee_id) = (e.organization_id, e.id)
      where e.organization_id = p_organization_id
        and e.membership_user_id = p_user_id
        and d.company_email is not null
      limit 1
    ),
    (select u.email from auth.users as u where u.id = p_user_id)
  )
  into v_email;

  return query select v_id, v_email;
end;
$$;

create or replace function public.mark_notifications_read(
  p_organization_id uuid,
  p_before timestamptz default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_updated integer := 0;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  perform 1
  from public.organization_memberships as m
  where m.organization_id = p_organization_id
    and m.user_id = v_actor
    and m.state = 'Active'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active workspace membership is required.';
  end if;

  update public.notifications as n
  set read_at = now()
  where n.organization_id = p_organization_id
    and n.user_id = v_actor
    and n.read_at is null
    and (p_before is null or n.created_at <= p_before);

  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

create or replace function public.mark_notification_read(
  p_organization_id uuid,
  p_notification_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_updated integer := 0;
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  perform 1
  from public.organization_memberships as m
  where m.organization_id = p_organization_id
    and m.user_id = v_actor
    and m.state = 'Active'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active workspace membership is required.';
  end if;

  update public.notifications as n
  set read_at = now()
  where n.organization_id = p_organization_id
    and n.id = p_notification_id
    and n.user_id = v_actor
    and n.read_at is null;

  get diagnostics v_updated = row_count;
  return v_updated > 0;
end;
$$;

create or replace function public.read_employee_request_for_notification(
  p_organization_id uuid,
  p_request_id uuid
)
returns table (
  requester_user_id uuid,
  request_type text,
  details jsonb,
  status text,
  decline_reason text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception using errcode = '42501', message = 'Authentication required.';
  end if;

  perform 1
  from public.organization_memberships as m
  where m.organization_id = p_organization_id
    and m.user_id = v_actor
    and m.workspace_role = 'HR'
    and m.state = 'Active'
  for share;
  if not found then
    raise exception using errcode = '42501', message = 'Active HR membership is required.';
  end if;

  return query
  select r.requester_user_id, r.request_type, r.details, r.status, r.decline_reason
  from public.employee_requests as r
  where r.organization_id = p_organization_id
    and r.id = p_request_id
  limit 1;
end;
$$;

-- 4. Grants --------------------------------------------------------------------------------------

revoke all on function
  public.create_notification(uuid, uuid, text, text, text, text),
  public.mark_notifications_read(uuid, timestamptz),
  public.mark_notification_read(uuid, uuid),
  public.read_employee_request_for_notification(uuid, uuid)
from public, anon, authenticated;

grant execute on function
  public.create_notification(uuid, uuid, text, text, text, text),
  public.mark_notifications_read(uuid, timestamptz),
  public.mark_notification_read(uuid, uuid),
  public.read_employee_request_for_notification(uuid, uuid)
to authenticated;

grant execute on function
  public.create_notification(uuid, uuid, text, text, text, text)
to service_role;

notify pgrst, 'reload schema';

COMMIT;
