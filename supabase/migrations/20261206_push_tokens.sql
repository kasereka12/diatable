-- Push notifications for the mobile app (app closed or in the background).
--
-- Each device registers its Expo push token here once signed in. Every row
-- inserted into notifications (new order, message, status change, driver
-- assigned, run offered… all already written by triggers) is then sent to
-- the user's devices by the send-push edge function, called by a Database
-- Webhook on notifications INSERT (set up in the dashboard, see
-- supabase/functions/send-push/index.ts).

create table if not exists push_tokens (
  token       text primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  platform    text check (platform in ('ios', 'android')),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_push_tokens_user on push_tokens (user_id);

alter table push_tokens enable row level security;

-- Read and remove one's own devices; writes go through the functions below.
drop policy if exists "push_tokens_select_own" on push_tokens;
create policy "push_tokens_select_own" on push_tokens
  for select using (auth.uid() = user_id);

drop policy if exists "push_tokens_delete_own" on push_tokens;
create policy "push_tokens_delete_own" on push_tokens
  for delete using (auth.uid() = user_id);

-- A device belongs to whoever signed in on it last: the token moves to the
-- new account (a plain upsert under RLS could not take it from the previous
-- user's row).
create or replace function register_push_token(p_token text, p_platform text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) > 512 or p_token !~ '^(Expo|Exponent)PushToken\[.+\]$' then
    raise exception 'invalid push token' using errcode = '22023';
  end if;
  insert into push_tokens (token, user_id, platform, updated_at)
  values (p_token, auth.uid(), case when p_platform in ('ios', 'android') then p_platform end, now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

-- Called on sign out, while the session is still valid.
create or replace function unregister_push_token(p_token text)
returns void language sql security definer set search_path = public as $$
  delete from push_tokens where token = p_token and user_id = auth.uid();
$$;

revoke all on function register_push_token(text, text) from public, anon;
revoke all on function unregister_push_token(text) from public, anon;
grant execute on function register_push_token(text, text) to authenticated;
grant execute on function unregister_push_token(text) to authenticated;
