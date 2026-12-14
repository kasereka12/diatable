-- Home cooks cook at home: their exact address and position must not be public.
--
-- Until now restaurants.address / latitude / longitude were readable by anyone
-- through the public API (restaurants and restaurant_listings), although the
-- site only shows a home cook's city.
--
-- From now on, for type = 'homecook':
--   - the exact address and position live in restaurant_private_locations,
--     readable only by the cook, the restaurants team (has_area) and a driver
--     with an active run there; writes go through the trigger below only;
--   - restaurants keeps address = null and the position rounded to 2 decimals
--     (about 1 km), enough for "near me" and delivery estimates;
--   - create-order and estimate-delivery (service role) read the exact values.
-- The phone and WhatsApp stay public: the cook enters them for customers.
--
-- Vendors keep writing address / latitude / longitude on restaurants as
-- before; the trigger moves the exact values to the private table. A value
-- equal to what is already stored (the masked one sent back by a form) is
-- not taken as a new exact value, and an empty one never erases it.
--
-- Apply after 20261231. Safe to run twice.

create table if not exists restaurant_private_locations (
  restaurant_id uuid primary key
    references restaurants(id) on delete cascade
    -- Checked at commit: the row is written by the BEFORE INSERT trigger,
    -- before the restaurant row exists.
    deferrable initially deferred,
  address    text,
  latitude   numeric(10,7),
  longitude  numeric(10,7),
  updated_at timestamptz not null default now()
);

alter table restaurant_private_locations enable row level security;
revoke all on restaurant_private_locations from anon, authenticated;
grant select on restaurant_private_locations to authenticated;

drop policy if exists "private_location_read" on restaurant_private_locations;
create policy "private_location_read" on restaurant_private_locations
  for select to authenticated
  using (
    exists (
      select 1 from restaurants r
      where r.id = restaurant_private_locations.restaurant_id
        and r.owner_id = (select auth.uid())
    )
    or (select has_area('restaurants'))
    or exists (
      select 1 from orders o
      where o.restaurant_id = restaurant_private_locations.restaurant_id
        and o.driver_id in (select my_active_driver_ids())
        and o.status not in ('delivered', 'cancelled')
    )
  );

-- ─── Existing home cooks: move the exact values, then mask ──────────────────
-- Done before the trigger exists, so the masked values are not taken as new
-- exact ones.
insert into restaurant_private_locations (restaurant_id, address, latitude, longitude)
select id, nullif(trim(address), ''), latitude, longitude
from restaurants
where type = 'homecook'
  and (nullif(trim(address), '') is not null or latitude is not null)
on conflict (restaurant_id) do nothing;

update restaurants
set address   = null,
    latitude  = round(latitude, 2),
    longitude = round(longitude, 2)
where type = 'homecook'
  and (address is not null
       or latitude  is distinct from round(latitude, 2)
       or longitude is distinct from round(longitude, 2));

-- ─── Trigger ────────────────────────────────────────────────────────────────
create or replace function homecook_private_location()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  was_homecook boolean := tg_op = 'UPDATE' and old.type = 'homecook';
  new_address  text;
  new_lat      numeric;
  new_lng      numeric;
  saved        restaurant_private_locations%rowtype;
begin
  if new.type = 'homecook' then
    -- Values that are really new (a form re-sending the masked ones is not).
    if not was_homecook or new.address is distinct from old.address then
      new_address := nullif(trim(new.address), '');
    end if;
    if not was_homecook
       or new.latitude is distinct from old.latitude
       or new.longitude is distinct from old.longitude then
      new_lat := new.latitude;
      new_lng := new.longitude;
    end if;

    if new_address is not null or new_lat is not null then
      insert into restaurant_private_locations as p (restaurant_id, address, latitude, longitude)
      values (new.id, new_address, new_lat, new_lng)
      on conflict (restaurant_id) do update set
        address    = coalesce(excluded.address, p.address),
        latitude   = coalesce(excluded.latitude, p.latitude),
        longitude  = case when excluded.latitude is not null then excluded.longitude else p.longitude end,
        updated_at = now();
    end if;

    new.address   := null;
    new.latitude  := round(new.latitude, 2);
    new.longitude := round(new.longitude, 2);

  elsif was_homecook then
    -- No longer a home cook: the exact values become the public ones again,
    -- unless this update brings new ones.
    select * into saved from restaurant_private_locations where restaurant_id = new.id;
    if found then
      if new.address is not distinct from old.address then new.address := saved.address; end if;
      if new.latitude is not distinct from old.latitude and new.longitude is not distinct from old.longitude then
        new.latitude  := saved.latitude;
        new.longitude := saved.longitude;
      end if;
      delete from restaurant_private_locations where restaurant_id = new.id;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function homecook_private_location() from public, anon, authenticated;

drop trigger if exists a_homecook_private_location on restaurants;
create trigger a_homecook_private_location
  before insert or update of type, address, latitude, longitude on restaurants
  for each row execute function homecook_private_location();

notify pgrst, 'reload schema';
