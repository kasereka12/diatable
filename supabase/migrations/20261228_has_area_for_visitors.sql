-- Hotfix: visitors who are not signed in (anon) could no longer read
-- restaurants or menus ("permission denied for function has_area").
--
-- 20261224 revoked EXECUTE on has_area() from anon, but the staff RLS
-- policies on restaurants, menu_items, reviews... call it, and Postgres
-- evaluates every permissive policy, so the whole read failed. For a visitor
-- has_area() simply returns false (no auth.uid()), so granting it is safe.

grant execute on function has_area(text) to anon;
