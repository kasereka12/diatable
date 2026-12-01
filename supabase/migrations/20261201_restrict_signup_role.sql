-- Security fix: self-registration as admin.
--
-- handle_new_user copied raw_user_meta_data->>'role' into profiles.role as-is.
-- Anyone holding the public anon key could call the Auth signup endpoint
-- directly with data: { role: 'admin' } and get an admin profile: the
-- protect_profile_privileged_fields trigger (20260724_user_status) only
-- guards UPDATE, not this INSERT.
--
-- Now only the roles people may legitimately pick when signing up are kept
-- (client, vendor from the web Register page, driver from the web driver
-- onboarding); anything else, admin included, becomes 'client'. Admins are
-- still promoted by an existing admin (is_admin() in the UPDATE guard).

create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested text := new.raw_user_meta_data->>'role';
begin
  insert into public.profiles (id, full_name, role, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    case when requested in ('client', 'vendor', 'driver') then requested else 'client' end,
    new.email
  );
  return new;
end;
$$;

-- The trigger itself is unchanged (after insert on auth.users → handle_new_user).
