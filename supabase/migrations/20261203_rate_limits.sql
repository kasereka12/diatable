-- Rate limiting in Postgres (replaces Upstash Redis).
--
-- The Edge Functions counted attempts in an Upstash Redis database that no
-- longer exists (DNS lookup fails), so every function calling
-- checkRateLimit answered 500: sign-in, sign-up, password reset, orders,
-- payments, reviews, vendor and driver creation.
--
-- Fixed window per key ("rl:<action>:<user id or IP>"): the first hit opens
-- a window of p_window_sec seconds, later hits in the window increment the
-- count, a hit after the window starts a new one. One atomic upsert, so
-- concurrent calls are counted correctly.
--
-- Only the service role (the Edge Functions) uses it: RLS on, no policies,
-- and the function is not executable by anon / authenticated.

create table if not exists rate_limits (
  key           text primary key,
  count         integer not null,
  window_start  timestamptz not null
);

alter table rate_limits enable row level security;

create or replace function hit_rate_limit(p_key text, p_window_sec integer)
returns table (hits integer, reset_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  now_ts timestamptz := now();
  win    interval    := make_interval(secs => p_window_sec);
begin
  -- Keep the table small: drop windows that ended more than a day ago.
  if random() < 0.01 then
    delete from rate_limits where window_start < now_ts - interval '1 day';
  end if;

  return query
  with up as (
    insert into rate_limits as r (key, count, window_start)
    values (p_key, 1, now_ts)
    on conflict (key) do update
      set count        = case when r.window_start + win <= now_ts then 1      else r.count + 1    end,
          window_start = case when r.window_start + win <= now_ts then now_ts else r.window_start end
    returning r.count as c, r.window_start + win as resets
  )
  select up.c, up.resets from up;
end;
$$;

revoke all on function hit_rate_limit(text, integer) from public, anon, authenticated;
grant execute on function hit_rate_limit(text, integer) to service_role;
