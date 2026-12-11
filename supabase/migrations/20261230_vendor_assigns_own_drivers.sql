-- A restaurant assigns by hand only its own drivers (owner rule, 2026-12-11).
--
-- Its own drivers are those it created from its dashboard
-- (delivery_drivers.restaurant_id = the order's restaurant). DiaTable's
-- external drivers are reached only through the automatic assignment,
-- which sends them offers (delivery_offers): the driver who accepts sets
-- driver_id himself. So when the restaurant owner writes orders.driver_id,
-- the driver must belong to that restaurant. Admins are not limited.
--
-- Error message starts with "own_driver_only" so the apps can say it plainly.

create or replace function guard_vendor_driver_choice()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.driver_id is null or new.driver_id is not distinct from old.driver_id then
    return new;
  end if;
  if not is_api_caller() or is_admin() then
    return new;
  end if;
  -- A driver accepting an offer assigns himself: allowed (checked elsewhere).
  if new.driver_id in (select my_active_driver_ids()) then
    return new;
  end if;
  if exists (select 1 from restaurants r where r.id = new.restaurant_id and r.owner_id = auth.uid())
     and not exists (
       select 1 from delivery_drivers d
       where d.id = new.driver_id and d.restaurant_id = new.restaurant_id
     ) then
    raise exception 'own_driver_only: DiaTable drivers are assigned through the automatic assignment' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- "ac_" runs after aa_guard_driver_order_update and ab_guard_driver_capacity.
drop trigger if exists ac_guard_vendor_driver_choice on orders;
create trigger ac_guard_vendor_driver_choice
  before update of driver_id on orders
  for each row execute procedure guard_vendor_driver_choice();
