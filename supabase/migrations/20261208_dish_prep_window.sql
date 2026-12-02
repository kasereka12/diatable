-- Preparation time per dish: a real window (min–max) entered by the vendor
-- for every dish, instead of a single number that defaulted to 15 min.
--
-- * menu_items.prep_time_max is new. A dish has a known window only when
--   both prep_time_min and prep_time_max are set: existing dishes only
--   have the old default min (15), so they count as "not filled in" until
--   the vendor edits them.
-- * restaurants.prep_time_min / prep_time_max are no longer typed by the
--   vendor: they are computed from the restaurant's available dishes
--   (fastest min – slowest max) by a trigger. No filled-in dish: both null,
--   and the apps show no time rather than a made-up one.
-- * restaurant_listings exposes prep_time_max (added at the end: a view can
--   only gain columns at the end with create or replace).

-- ── 1. Dish window ──────────────────────────────────────────────────────────
alter table menu_items add column if not exists prep_time_max integer;
alter table menu_items alter column prep_time_min drop default;

alter table menu_items drop constraint if exists menu_items_prep_window_check;
alter table menu_items add constraint menu_items_prep_window_check check (
  prep_time_max is null
  or (prep_time_min is not null
      and prep_time_min between 1 and 300
      and prep_time_max between prep_time_min and 300)
);

-- ── 2. Restaurant window, computed from its dishes ──────────────────────────
alter table restaurants add column if not exists prep_time_max integer;
alter table restaurants alter column prep_time_min drop default;
alter table restaurants alter column prep_time_min drop not null;

create or replace function refresh_restaurant_prep_window(p_restaurant_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update restaurants r
  set prep_time_min = w.min_time,
      prep_time_max = w.max_time
  from (
    select min(m.prep_time_min) as min_time, max(m.prep_time_max) as max_time
    from menu_items m
    where m.restaurant_id = p_restaurant_id
      and m.is_available
      and m.prep_time_min is not null
      and m.prep_time_max is not null
  ) w
  where r.id = p_restaurant_id
    and (r.prep_time_min is distinct from w.min_time or r.prep_time_max is distinct from w.max_time);
$$;

revoke all on function refresh_restaurant_prep_window(uuid) from public, anon, authenticated;

create or replace function menu_items_refresh_prep_window()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.restaurant_id is not null then
    perform refresh_restaurant_prep_window(old.restaurant_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') and new.restaurant_id is not null
     and (tg_op = 'INSERT' or new.restaurant_id is distinct from old.restaurant_id) then
    perform refresh_restaurant_prep_window(new.restaurant_id);
  end if;
  return null;
end;
$$;

drop trigger if exists menu_items_prep_window on menu_items;
create trigger menu_items_prep_window
  after insert or delete or update of prep_time_min, prep_time_max, is_available, restaurant_id
  on menu_items
  for each row execute function menu_items_refresh_prep_window();

-- The vendor can no longer type the restaurant time: it always follows the dishes.
create or replace function guard_restaurant_prep_window()
returns trigger
language plpgsql
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.prep_time_min := null;
      new.prep_time_max := null;
    else
      new.prep_time_min := old.prep_time_min;
      new.prep_time_max := old.prep_time_max;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists guard_restaurant_prep_window on restaurants;
create trigger guard_restaurant_prep_window
  before insert or update on restaurants
  for each row execute function guard_restaurant_prep_window();

-- Recompute every restaurant now (the old typed value is replaced).
update restaurants set prep_time_min = null, prep_time_max = null;
select refresh_restaurant_prep_window(id) from restaurants;

-- ── 3. Listing view ─────────────────────────────────────────────────────────
create or replace view restaurant_listings as
select
  r.id, r.owner_id, r.type, r.name, r.cuisine, r.cuisine_label, r.flag, r.emoji, r.gradient,
  r.location, r.address, r.description, r.hours, r.phone, r.whatsapp, r.instagram, r.image_url,
  r.is_verified, r.is_active, r.is_open, r.is_home_featured,
  r.latitude, r.longitude, r.prep_time_min, r.created_at,
  coalesce(s.plan, 'free')::text as plan,
  coalesce(vs.review_count, 0)   as reviews,
  vs.avg_rating                  as rating,
  case coalesce(s.plan, 'free')
    when 'premium' then 2
    when 'pro'     then 1
    else 0
  end as plan_rank,
  r.prep_time_max
from restaurants r
left join subscriptions s
  on s.vendor_id = r.owner_id and s.status = 'active'
left join vendeurs_stats vs
  on vs.restaurant_id = r.id
where r.is_active = true;

grant select on restaurant_listings to anon, authenticated;
