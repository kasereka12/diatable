-- Privacy: delivery_drivers was readable by anyone, signed in or not
-- ("drivers_read" using (true)): every driver's phone, email, licence
-- number, document paths and live position.
--
-- Now a row is read by the driver themselves (including the first email
-- claim), the restaurant that employs them and admins. To assign a run, a
-- vendor also needs the other drivers it may call on (active external
-- drivers): assignable_drivers() returns only what that takes — name,
-- vehicle, availability and the distance to the restaurant, computed here
-- so the driver's exact position never leaves the database.

drop policy if exists "drivers_read" on delivery_drivers;
create policy "drivers_read" on delivery_drivers
  for select using (
    auth.uid() = profile_id
    or (profile_id is null and email = (auth.jwt() ->> 'email'))
    or (
      restaurant_id is not null
      and exists (
        select 1 from restaurants r
        where r.id = restaurant_id and r.owner_id = auth.uid()
      )
    )
    or is_admin()
  );

create or replace function assignable_drivers(p_restaurant_id uuid)
returns table (
  id            uuid,
  full_name     text,
  type          text,
  restaurant_id uuid,
  vehicle_type  text,
  is_available  boolean,
  is_active     boolean,
  is_suspended  boolean,
  distance_km   numeric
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
         end
  from delivery_drivers d
  where d.is_active
    and (d.restaurant_id = p_restaurant_id or d.type = 'external')
  order by d.is_available desc, d.full_name;
end;
$$;

revoke all on function assignable_drivers(uuid) from public, anon;
grant execute on function assignable_drivers(uuid) to authenticated;
