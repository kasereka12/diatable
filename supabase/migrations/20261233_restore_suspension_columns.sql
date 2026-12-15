-- Hotfix: a vendor could not change anything on their restaurant (closing
-- the table from the app failed with "L'action n'a pas abouti").
--
-- guard_restaurant_fields() and guard_delivery_driver_fields() (20261204)
-- read deactivated_by_suspension, a column added by
-- 20260727_suspension_reactivation.sql, which was never run on production:
--   ERROR 42703: record "new" has no field "deactivated_by_suspension"
-- So every update by a vendor on restaurants, and by a driver on
-- delivery_drivers, failed. This re-runs 20260727; safe to run again.

alter table restaurants
  add column if not exists deactivated_by_suspension boolean not null default false;

alter table delivery_drivers
  add column if not exists deactivated_by_suspension boolean not null default false;

-- Suspending a vendor/driver takes their listing down and marks it; making
-- them active again brings back exactly the rows the suspension took down.
create or replace function cascade_profile_suspension()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.status is distinct from new.status then
    if new.status in ('suspended', 'banned') then
      update restaurants
        set is_active = false, deactivated_by_suspension = true
        where owner_id = new.id and is_active = true;
      update delivery_drivers
        set is_active = false, deactivated_by_suspension = true
        where profile_id = new.id and is_active = true;
    elsif new.status = 'active' then
      update restaurants
        set is_active = true, deactivated_by_suspension = false
        where owner_id = new.id and deactivated_by_suspension = true;
      update delivery_drivers
        set is_active = true, deactivated_by_suspension = false
        where profile_id = new.id and deactivated_by_suspension = true;
    end if;
  end if;
  return new;
end;
$$;
