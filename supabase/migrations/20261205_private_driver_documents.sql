-- Security: driver documents (licence and vehicle photos) were in a public
-- bucket with a public SELECT policy: anyone with a link (or who guessed a
-- path) could open someone's driving licence, and any signed-in user could
-- overwrite any file in the bucket.
--
-- The bucket becomes private. The apps now store the object path in
-- delivery_drivers (older rows keep their former public URL, the apps
-- extract the path from it) and display the photos through short-lived
-- signed URLs, which need the SELECT policy below:
--   - an admin (document review),
--   - whoever uploaded the file (the driver, or the vendor adding a
--     restaurant driver),
--   - the driver whose row id is the first folder of the path.

update storage.buckets set public = false where id = 'driver-documents';

drop policy if exists "driver_documents_read" on storage.objects;
create policy "driver_documents_read"
  on storage.objects for select
  using (
    bucket_id = 'driver-documents'
    and (
      is_admin()
      or owner_id = auth.uid()::text
      or (storage.foldername(name))[1] in (
        select id::text from public.delivery_drivers where profile_id = auth.uid()
      )
    )
  );

drop policy if exists "driver_documents_update" on storage.objects;
create policy "driver_documents_update"
  on storage.objects for update
  using (bucket_id = 'driver-documents' and (is_admin() or owner_id = auth.uid()::text));

-- Uploads: signed-in drivers and vendors only (clients have no reason to).
drop policy if exists "driver_documents_insert" on storage.objects;
create policy "driver_documents_insert"
  on storage.objects for insert
  with check (
    bucket_id = 'driver-documents'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('driver', 'vendor', 'admin')
    )
  );
