-- J-07 review draft. Apply as the database owner in an approved environment.
-- Requires Supabase Auth and public.platform_administrators (user_id, active).
begin;

create table public.demo_booking_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 120),
  email text not null check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  contact_number text not null check (
    contact_number ~ '^\+?[0-9(). -]+$'
    and char_length(contact_number) <= 30
    and char_length(regexp_replace(contact_number, '[^0-9]', '', 'g')) between 7 and 15
  ),
  company_name text not null check (char_length(btrim(company_name)) between 1 and 150),
  company_address text not null check (char_length(btrim(company_address)) between 1 and 300),
  position text not null check (char_length(btrim(position)) between 1 and 120),
  employee_count integer not null check (employee_count between 1 and 1000000),
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at = starts_at + interval '90 minutes'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default statement_timestamp(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  check ((status = 'pending') = (reviewed_at is null)),
  constraint demo_booking_no_overlap exclude using gist (tstzrange(starts_at, ends_at, '[)') with &&)
    where (status in ('pending', 'approved'))
);

create index demo_booking_requests_created_idx
  on public.demo_booking_requests (created_at desc, id desc);

create table public.demo_booking_notifications (
  booking_id uuid not null references public.demo_booking_requests(id) on delete cascade,
  recipient_user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz,
  primary key (booking_id, recipient_user_id)
);

create index demo_booking_notifications_recipient_idx
  on public.demo_booking_notifications (recipient_user_id, read_at);

alter table public.demo_booking_requests enable row level security;
alter table public.demo_booking_notifications enable row level security;
revoke all on public.demo_booking_requests, public.demo_booking_notifications from public, anon, authenticated;
grant select on public.demo_booking_requests, public.demo_booking_notifications to authenticated;

create policy "Active platform admins read demo requests" on public.demo_booking_requests
  for select to authenticated using (
    exists (select 1 from public.platform_administrators
      where user_id = (select auth.uid()) and active)
  );

create policy "Active platform admins read their own demo notifications" on public.demo_booking_notifications
  for select to authenticated using (
    recipient_user_id = (select auth.uid())
    and exists (select 1 from public.platform_administrators
      where user_id = (select auth.uid()) and active)
  );

-- Return anonymous availability without exposing reservation or contact data.
create function public.demo_booking_available_times(p_date date)
returns table (slot_time text)
language sql stable security definer
set search_path = ''
as $$
  select to_char(candidate.local_start, 'HH24:MI')
  from generate_series(
    p_date + time '09:00', p_date + time '16:30', interval '90 minutes'
  ) as candidate(local_start)
  cross join lateral (
    select candidate.local_start at time zone 'Asia/Manila' as starts_at
  ) as slot
  where p_date between (statement_timestamp() at time zone 'Asia/Manila')::date
    and (statement_timestamp() at time zone 'Asia/Manila')::date + 60
    and extract(isodow from p_date) between 1 and 5
    and slot.starts_at > statement_timestamp()
    and not exists (
      select 1 from public.demo_booking_requests as request
      where request.status in ('pending', 'approved')
        and tstzrange(request.starts_at, request.ends_at, '[)')
          && tstzrange(slot.starts_at, (candidate.local_start + interval '90 minutes') at time zone 'Asia/Manila', '[)')
    )
  order by candidate.local_start
$$;

create function public.submit_demo_booking(
  p_full_name text, p_email text, p_contact_number text, p_company_name text,
  p_company_address text, p_position text, p_employee_count integer,
  p_date date, p_time text
)
returns text
language plpgsql security definer
set search_path = ''
as $$
declare
  requested_start timestamptz;
  new_booking_id uuid;
begin
  if not exists (
    select 1 from public.demo_booking_available_times(p_date) as slot where slot.slot_time = p_time
  ) then
    return 'slot_unavailable';
  end if;

  requested_start := (p_date + p_time::time) at time zone 'Asia/Manila';

  insert into public.demo_booking_requests (
    full_name, email, contact_number, company_name, company_address, position, employee_count,
    starts_at, ends_at
  ) values (
    btrim(p_full_name), lower(btrim(p_email)), btrim(p_contact_number), btrim(p_company_name),
    btrim(p_company_address), btrim(p_position), p_employee_count, requested_start, requested_start + interval '90 minutes'
  ) returning id into new_booking_id;

  insert into public.demo_booking_notifications (booking_id, recipient_user_id)
  select new_booking_id, user_id from public.platform_administrators where active;

  if not found then
    raise exception 'No active demo booking reviewers' using errcode = '55000';
  end if;

  return 'submitted';
exception
  when exclusion_violation then return 'slot_unavailable';
end;
$$;

create function public.review_demo_booking(p_booking_id uuid, p_decision text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  reviewer uuid := auth.uid();
begin
  -- Lock the active assignment through the review transaction.
  perform 1 from public.platform_administrators where user_id = reviewer and active for share;
  if not found then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;

  update public.demo_booking_requests
  set status = p_decision, reviewed_by = reviewer, reviewed_at = statement_timestamp()
  where id = p_booking_id and status = 'pending'
    and (p_decision = 'declined' or starts_at > statement_timestamp());

  return found;
end;
$$;

create function public.mark_demo_notifications_read()
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  recipient uuid := auth.uid();
begin
  perform 1 from public.platform_administrators where user_id = recipient and active for share;
  if not found then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;

  update public.demo_booking_notifications
  set read_at = statement_timestamp()
  where recipient_user_id = recipient and read_at is null;
end;
$$;

revoke execute on function public.demo_booking_available_times(date) from public, anon, authenticated;
revoke execute on function public.submit_demo_booking(text, text, text, text, text, text, integer, date, text) from public, anon, authenticated;
revoke execute on function public.review_demo_booking(uuid, text) from public, anon, authenticated;
revoke execute on function public.mark_demo_notifications_read() from public, anon, authenticated;
grant execute on function public.demo_booking_available_times(date) to anon, authenticated;
grant execute on function public.submit_demo_booking(text, text, text, text, text, text, integer, date, text) to anon, authenticated;
grant execute on function public.review_demo_booking(uuid, text) to authenticated;
grant execute on function public.mark_demo_notifications_read() to authenticated;

commit;
