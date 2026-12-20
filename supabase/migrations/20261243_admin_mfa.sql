-- Two-factor sign-in for admins and staff (owner decision 2026-12-20).
--
-- Admin and staff rights now need a session confirmed with a 6-digit code
-- from an authenticator app (Supabase MFA, TOTP): the session's assurance
-- level must be aal2. A password alone (aal1) no longer opens anything an
-- admin or a staff member can see or change, even through the API directly.
-- The site's admin space asks for the code (and sets up the app the first
-- time) before showing anything.
--
-- How: is_admin() was created in the dashboard (it is not in the repo), so
-- its current body is copied as is into is_admin_role(), and is_admin()
-- becomes is_admin_role() AND mfa_verified(). Same function (same OID), so
-- every policy and function that calls is_admin() follows. has_area() (staff)
-- gets the same condition.
--
-- Lost phone: in the SQL editor,
--   delete from auth.mfa_factors where user_id = '<the account id>';
-- the next sign-in sets up a new authenticator.
--
-- Needs MFA (TOTP) enabled: Supabase > Authentication > Multi-Factor.
-- Apply after 20261242. Safe to run twice.

create or replace function mfa_verified()
returns boolean language sql stable set search_path = public as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
$$;
grant execute on function mfa_verified() to anon, authenticated;

-- Copy the current is_admin() body once (skipped when already wrapped).
do $$
declare
  src  text;
  lang text;
begin
  select p.prosrc, l.lanname into src, lang
  from pg_proc p
  join pg_language l on l.oid = p.prolang
  where p.proname = 'is_admin'
    and p.pronamespace = 'public'::regnamespace
    and p.pronargs = 0;

  if src is null then
    raise exception 'is_admin() not found';
  end if;
  if src ilike '%is_admin_role()%' then
    return;
  end if;

  execute format(
    'create or replace function is_admin_role() returns boolean language %s stable security definer set search_path = public as %L',
    lang, src);
end;
$$;
revoke all on function is_admin_role() from public, anon;
grant execute on function is_admin_role() to authenticated;

create or replace function is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin_role() and mfa_verified()
$$;

-- Staff: same areas as 20261227, with the code required.
create or replace function has_area(p_area text)
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or (mfa_verified() and exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and p.role = 'staff'
      and coalesce(p.status, 'active') = 'active'
      and p.staff_team = any (case p_area
        when 'overview'        then array['marketing', 'quality', 'finance', 'sales']
        when 'people'          then array['marketing', 'quality', 'finance', 'sales']
        when 'restaurants'     then array['quality', 'sales']
        when 'vitrine'         then array['marketing', 'sales']
        when 'drivers'         then array['quality']
        when 'orders'          then array['quality', 'finance']
        when 'reviews'         then array['marketing', 'quality']
        when 'messages'        then array['marketing', 'quality', 'sales']
        when 'subscriptions'   then array['finance', 'sales']
        when 'wallets'         then array['finance']
        when 'gallery'         then array['marketing']
        when 'promos'          then array['marketing']
        when 'trust_identity'  then array['quality']
        when 'trust_money'     then array['finance']
        when 'incidents'       then array['quality']
        when 'finance_reports' then array['finance']
        when 'pipeline'        then array['sales']
        when 'growth'          then array['marketing']
        else array[]::text[]   -- 'orders_write', 'audit' and anything unknown: super admin only
      end)
  ))
$$;
