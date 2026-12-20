-- Uploads: only photos, checked by the storage server itself (security audit
-- 2026-12-20). Until now only the browser checked the type (accept="image/*"),
-- so anyone calling the storage API directly could store any file (HTML,
-- script, executable, very large file) and have it served from our buckets.
--
-- Every upload in the site and the app is a photo: JPEG from the app (the
-- image picker re-encodes), JPEG / PNG / WebP from the site. Phone photos are
-- not resized before upload on the site, hence 10 MB; profile photos 5 MB,
-- as the site already told users.
--
-- Also: restaurant_wallets (balances of each restaurant) was selectable by
-- visitors. Its amounts showed 0 for them (security_invoker view over tables
-- they cannot read), but only signed-in vendors and admins use it.
--
-- Changes settings only, no data. Safe to run twice.

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'],
    file_size_limit    = 10 * 1024 * 1024
where id in ('menuimages', 'restaurant-images', 'driver-documents');

update storage.buckets
set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'],
    file_size_limit    = 5 * 1024 * 1024
where id = 'avatars';

revoke select on restaurant_wallets from anon;
