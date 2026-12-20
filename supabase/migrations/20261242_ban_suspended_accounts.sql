-- Suspended or banned accounts are refused by Supabase Auth itself (owner
-- decision 2026-12-20, with direct sign-in on the site).
--
-- Until now a suspension only changed profiles.status: the site and the app
-- signed the account out after sign-in, but Supabase Auth still handed out
-- sessions to anyone calling its public API directly.
--
-- From now on, when an admin changes profiles.status:
--   - suspended or banned: auth.users.banned_until = 'infinity' (sign-in by
--     password, phone code or Google refused with "user_banned", session
--     refresh refused too) and the account's sessions are deleted, so no
--     refresh token survives. An access token already issued stays valid
--     until it expires (one hour at most); the site and the app sign the
--     account out on their next profile load, as before;
--   - active again: banned_until = null, the account can sign in.
-- Existing suspended / banned profiles are banned now.
--
-- Apply after 20261241. Safe to run twice.

create or replace function sync_auth_ban()
returns trigger language plpgsql security definer set search_path = public, auth as $$
begin
  if new.status is distinct from old.status then
    if new.status in ('suspended', 'banned') then
      update auth.users set banned_until = 'infinity' where id = new.id;
      delete from auth.sessions where user_id = new.id;
    elsif new.status = 'active' then
      update auth.users set banned_until = null where id = new.id;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function sync_auth_ban() from public, anon, authenticated;

drop trigger if exists sync_auth_ban on profiles;
create trigger sync_auth_ban
  after update of status on profiles
  for each row execute procedure sync_auth_ban();

-- Accounts already suspended or banned.
update auth.users u
set banned_until = 'infinity'
from profiles p
where p.id = u.id
  and p.status in ('suspended', 'banned')
  and (u.banned_until is null or u.banned_until < now());

delete from auth.sessions s
using profiles p
where p.id = s.user_id
  and p.status in ('suspended', 'banned');
