-- J-44 review draft: server-only rate-limit storage for public forms
-- (Sign in, Forgot password, New organization sign up, Employee sign up, Demo booking).
-- Stores only SHA-256 hashes of (scope + IP/email); no plaintext emails or IPs are persisted.

begin;

create table if not exists public.public_rate_limits (
  key_hash text primary key check (key_hash ~ '^[0-9a-f]{64}$'),
  attempts integer not null check (attempts >= 0),
  window_started_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists public_rate_limits_expires_at_idx
  on public.public_rate_limits (expires_at);

alter table public.public_rate_limits enable row level security;

revoke all on table public.public_rate_limits from public, anon, authenticated;

create or replace function public.check_public_rate_limit(
  p_key_hash text,
  p_max_attempts integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_attempts integer;
  v_expires_at timestamptz;
begin
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$' or p_max_attempts is null or p_max_attempts < 1 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;

  select rl.attempts, rl.expires_at
  into v_attempts, v_expires_at
  from public.public_rate_limits as rl
  where rl.key_hash = p_key_hash;

  if not found or v_expires_at <= v_now then
    return query select true, 0;
    return;
  end if;

  if v_attempts >= p_max_attempts then
    return query select false, greatest(1, ceil(extract(epoch from (v_expires_at - v_now)))::integer);
    return;
  end if;

  return query select true, 0;
end;
$$;

create or replace function public.consume_public_rate_limit(
  p_key_hash text,
  p_max_attempts integer,
  p_window_seconds integer
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_window interval;
  v_attempts integer;
  v_expires_at timestamptz;
begin
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$'
    or p_max_attempts is null or p_max_attempts < 1
    or p_window_seconds is null or p_window_seconds < 1 then
    raise exception 'Invalid rate limit arguments' using errcode = '22023';
  end if;

  v_window := make_interval(secs => p_window_seconds);

  insert into public.public_rate_limits (key_hash, attempts, window_started_at, expires_at)
  values (p_key_hash, 1, v_now, v_now + v_window)
  on conflict (key_hash) do update
    set attempts = case
          when public.public_rate_limits.expires_at <= v_now then 1
          when public.public_rate_limits.attempts < p_max_attempts then public.public_rate_limits.attempts + 1
          else public.public_rate_limits.attempts + 1
        end,
        window_started_at = case
          when public.public_rate_limits.expires_at <= v_now then v_now
          else public.public_rate_limits.window_started_at
        end,
        expires_at = case
          when public.public_rate_limits.expires_at <= v_now then v_now + v_window
          else public.public_rate_limits.expires_at
        end
  returning public.public_rate_limits.attempts, public.public_rate_limits.expires_at
  into v_attempts, v_expires_at;

  if v_attempts > p_max_attempts then
    return query select false, greatest(1, ceil(extract(epoch from (v_expires_at - v_now)))::integer);
    return;
  end if;

  return query select true, 0;
end;
$$;

create or replace function public.reset_public_rate_limit(p_key_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$' then
    return;
  end if;
  delete from public.public_rate_limits where key_hash = p_key_hash;
end;
$$;

revoke all on function public.check_public_rate_limit(text, integer) from public, anon, authenticated;
revoke all on function public.consume_public_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.reset_public_rate_limit(text) from public, anon, authenticated;

grant execute on function public.check_public_rate_limit(text, integer) to service_role;
grant execute on function public.consume_public_rate_limit(text, integer, integer) to service_role;
grant execute on function public.reset_public_rate_limit(text) to service_role;

commit;
