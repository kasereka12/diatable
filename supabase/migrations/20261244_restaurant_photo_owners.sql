-- Dish and cover photos: only the table's owner may add or replace them
-- (security audit 2026-12-21).
--
-- The policies made in the dashboard on menuimages and restaurant-images
-- only checked that the caller was signed in: any account, a customer
-- included, could upload or overwrite any table's photos.
--
-- Every upload path starts with the restaurant id (site: <id>/cover.<ext>,
-- <id>/<dish>.<ext>; app: dishImagePath() = <id>/<dish>.jpg). From now on
-- writing there needs that restaurant's owner, or DiaTable's restaurants
-- team (has_area('restaurants'): admin or staff, with the 2FA code).
-- Public reading is unchanged.
--
-- Apply after 20261243. Safe to run twice.

create or replace function can_write_restaurant_folder(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select has_area('restaurants') or exists (
    select 1 from restaurants r
    where r.id::text = (storage.foldername(p_name))[1]
      and r.owner_id = auth.uid()
  )
$$;
revoke all on function can_write_restaurant_folder(text) from public, anon;
grant execute on function can_write_restaurant_folder(text) to authenticated;

drop policy if exists "Upload restaurant image" on storage.objects;
drop policy if exists "Update restaurant image" on storage.objects;
drop policy if exists "Upload menu images" on storage.objects;
drop policy if exists "Update menu images" on storage.objects;
drop policy if exists "restaurant_photos_insert" on storage.objects;
drop policy if exists "restaurant_photos_update" on storage.objects;

create policy "restaurant_photos_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('menuimages', 'restaurant-images')
    and can_write_restaurant_folder(name)
  );

create policy "restaurant_photos_update" on storage.objects
  for update to authenticated
  using (
    bucket_id in ('menuimages', 'restaurant-images')
    and can_write_restaurant_folder(name)
  )
  with check (
    bucket_id in ('menuimages', 'restaurant-images')
    and can_write_restaurant_folder(name)
  );
