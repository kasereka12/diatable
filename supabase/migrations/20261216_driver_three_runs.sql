-- A driver carries at most 3 runs at the same time.
--
-- 1. Any assignment (driver accepting an offer, vendor assigning, auto
--    assignment) is refused when the driver already has 3 runs in progress
--    (status neither delivered nor cancelled). Error message starts with
--    "driver_full" so the apps can say it plainly.
-- 2. assignable_drivers() also returns active_runs, so the vendor sees who is
--    full and the auto assignment skips them. Availability (is_available)
--    stays the driver's own switch: being assigned no longer turns it off.

create or replace function guard_driver_capacity()
returns trigger language plpgsql set search_path = public as $$
declare
  v_active integer;
begin
  if new.driver_id is not null and new.driver_id is distinct from old.driver_id then
    select count(*) into v_active
    from orders o
    where o.driver_id = new.driver_id
      and o.id <> new.id
      and o.status not in ('delivered', 'cancelled');
    if v_active >= 3 then
      raise exception 'driver_full: this driver already has 3 runs in progress' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- "ab_" runs right after "aa_guard_driver_order_update" (alphabetical order).
drop trigger if exists ab_guard_driver_capacity on orders;
create trigger ab_guard_driver_capacity
  before update of driver_id on orders
  for each row execute procedure guard_driver_capacity();

drop function if exists assignable_drivers(uuid);
create function assignable_drivers(p_restaurant_id uuid)
returns table (
  id            uuid,
  full_name     text,
  type          text,
  restaurant_id uuid,
  vehicle_type  text,
  is_available  boolean,
  is_active     boolean,
  is_suspended  boolean,
  distance_km   numeric,
  active_runs   integer
)
language plpgsql stable security definer set search_path = public as $$
declare
  r_lat numeric;
  r_lng numeric;
begin
  select r.latitude, r.longitude into r_lat, r_lng
  from restaurants r
  where r.id = p_restaurant_id and (r.owner_id = auth.uid() or is_admin());
  if not found then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  return query
  select d.id, d.full_name, d.type, d.restaurant_id, d.vehicle_type,
         d.is_available, d.is_active, d.is_suspended,
         case
           when d.current_lat is null or d.current_lng is null or r_lat is null or r_lng is null then null
           else round((6371 * 2 * asin(sqrt(
             power(sin(radians(d.current_lat - r_lat) / 2), 2)
             + cos(radians(r_lat)) * cos(radians(d.current_lat))
               * power(sin(radians(d.current_lng - r_lng) / 2), 2)
           )))::numeric, 2)
         end,
         (select count(*)::int from orders o
          where o.driver_id = d.id and o.status not in ('delivered', 'cancelled'))
  from delivery_drivers d
  where d.is_active
    and (d.restaurant_id = p_restaurant_id or d.type = 'external')
  order by d.is_available desc, d.full_name;
end;
$$;

revoke all on function assignable_drivers(uuid) from public, anon;
grant execute on function assignable_drivers(uuid) to authenticated;
