-- Live refresh of the public catalogue (owner request 2026-12-09).
--
-- One tiny row, public_data_version, is bumped whenever public data changes
-- (restaurants, menus, options, reviews, delivery settings) and when a
-- customer rates a driver (driver_id only, the rating itself never travels). The website
-- listens to that single row over Realtime and refreshes what it shows; on
-- start it also compares the row with the version it saved, so a visitor
-- coming back with a browser cache never sees an outdated menu.
-- Only a timestamp and a restaurant id travel, never the changed data.

create table if not exists public_data_version (
  id            int primary key default 1 check (id = 1),
  changed_at    timestamptz not null default now(),
  scope         text,          -- table that changed
  restaurant_id uuid,          -- restaurant concerned, null for global settings
  driver_id     uuid           -- driver concerned (driver ratings)
);
alter table public_data_version add column if not exists driver_id uuid;
insert into public_data_version (id) values (1) on conflict (id) do nothing;

alter table public_data_version enable row level security;
drop policy if exists "public_data_version_read" on public_data_version;
create policy "public_data_version_read" on public_data_version for select using (true);
-- no write policy: only the trigger below writes.

create or replace function bump_public_data_version()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  rec jsonb := to_jsonb(coalesce(new, old));
  rid uuid;
  did uuid := case when tg_table_name = 'driver_reviews' then (rec ->> 'driver_id')::uuid end;
begin
  rid := case tg_table_name
    when 'restaurants' then (rec ->> 'id')::uuid
    when 'menu_items' then (rec ->> 'restaurant_id')::uuid
    when 'reviews' then (rec ->> 'restaurant_id')::uuid
    when 'menu_option_groups' then (select m.restaurant_id from menu_items m where m.id = (rec ->> 'menu_item_id')::uuid)
    when 'menu_options' then (select m.restaurant_id from menu_option_groups g join menu_items m on m.id = g.menu_item_id where g.id = (rec ->> 'group_id')::uuid)
    else null
  end;
  update public_data_version set changed_at = now(), scope = tg_table_name, restaurant_id = rid, driver_id = did where id = 1;
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['restaurants', 'menu_items', 'menu_option_groups', 'menu_options', 'reviews', 'platform_settings', 'delivery_time_slots', 'driver_reviews'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists zz_bump_public_version on public.%I', t);
    execute format('create trigger zz_bump_public_version after insert or update or delete on public.%I for each row execute procedure bump_public_data_version()', t);
  end loop;
end $$;

-- Realtime: broadcast changes of that row.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'public_data_version'
  ) then
    alter publication supabase_realtime add table public_data_version;
  end if;
end $$;
