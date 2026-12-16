-- J-25 review draft. Apply in the approved environment after J-07.
begin;

alter table public.demo_booking_requests
  add column if not exists meeting_link text,
  add column if not exists rejection_reason text,
  add column if not exists result_email_state text
    check (result_email_state in ('queued', 'sending', 'sent', 'failed')),
  add column if not exists result_email_claim_id uuid,
  add column if not exists result_email_claimed_at timestamptz;

-- The previous RPC could review a request without details. Replace it.
drop function if exists public.review_demo_booking(uuid, text);
create or replace function public.review_demo_booking(
  p_booking_id uuid, p_decision text, p_detail text
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  reviewer uuid := auth.uid();
  detail text := btrim(p_detail);
begin
  perform 1 from public.platform_administrators where user_id = reviewer and active for share;
  if not found then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  if p_decision is null or p_decision not in ('approved', 'declined') then
    raise exception 'Invalid decision' using errcode = '22023';
  end if;
  if detail is null or detail !~ '[^[:space:]]' then
    raise exception 'Review details are required' using errcode = '22023';
  end if;
  if p_decision = 'approved' and (
      char_length(detail) > 2048
      or detail !~ '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?([/?#][^[:space:]]*)?$'
      or position(chr(92) in detail) > 0
    ) then
    raise exception 'A valid HTTPS meeting link is required' using errcode = '22023';
  end if;
  if p_decision = 'declined' and char_length(detail) > 1000 then
    raise exception 'The rejection reason is too long' using errcode = '22023';
  end if;

  update public.demo_booking_requests
  set status = p_decision, reviewed_by = reviewer, reviewed_at = statement_timestamp(),
      meeting_link = case when p_decision = 'approved' then detail end,
      rejection_reason = case when p_decision = 'declined' then detail end,
      result_email_state = 'queued'
  where id = p_booking_id and status = 'pending'
    and (p_decision = 'declined' or starts_at > statement_timestamp());
  return found;
end;
$$;

create or replace function public.claim_demo_result_email(p_booking_id uuid)
returns table (
  claim_id uuid, email text, full_name text, company_name text,
  starts_at timestamptz, ends_at timestamptz, decision text,
  meeting_link text, rejection_reason text
)
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.platform_administrators where user_id = auth.uid() and active for share;
  if not found then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  return query
    update public.demo_booking_requests as booking
    set result_email_state = 'sending', result_email_claim_id = gen_random_uuid(),
        result_email_claimed_at = statement_timestamp()
    where booking.id = p_booking_id
      and (
        booking.result_email_state in ('queued', 'failed')
        or (booking.result_email_state = 'sending'
          and booking.result_email_claimed_at <= statement_timestamp() - interval '5 minutes')
      )
    returning booking.result_email_claim_id, booking.email, booking.full_name,
      booking.company_name, booking.starts_at, booking.ends_at, booking.status,
      booking.meeting_link, booking.rejection_reason;
end;
$$;

create or replace function public.finish_demo_result_email(
  p_booking_id uuid, p_claim_id uuid, p_sent boolean
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  perform 1 from public.platform_administrators where user_id = auth.uid() and active for share;
  if not found then
    raise exception 'Platform administrator access required' using errcode = '42501';
  end if;
  update public.demo_booking_requests
  set result_email_state = case when p_sent then 'sent' else 'failed' end,
      result_email_claim_id = null, result_email_claimed_at = null
  where id = p_booking_id and result_email_state = 'sending' and result_email_claim_id = p_claim_id;
  return found;
end;
$$;

revoke execute on function public.review_demo_booking(uuid, text, text),
  public.claim_demo_result_email(uuid), public.finish_demo_result_email(uuid, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.review_demo_booking(uuid, text, text),
  public.claim_demo_result_email(uuid), public.finish_demo_result_email(uuid, uuid, boolean)
  to authenticated;

commit;
