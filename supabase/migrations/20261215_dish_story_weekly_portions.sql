-- Dishes explained to the curious, weekly rendezvous, limited portions.
--
-- menu_items.explanation : what the dish is, in a sentence (for people who
--                          discover it), written by the vendor.
-- menu_items.eaten_with  : "se mange avec…" (attiéké, riz, à la main…).
-- menu_items.weekly_day  : the dish's day (0 = Sunday … 6 = Saturday), e.g.
--                          "Thiéboudienne du vendredi": orderable that day only.
-- menu_items.daily_portions : portions cooked per day; orders stop at zero.
-- dish_portions_left()   : portions left today (Casablanca) per dish, counting
--                          every order not cancelled for today, including
--                          orders scheduled for today.

alter table menu_items
  add column if not exists explanation    text,
  add column if not exists eaten_with     text,
  add column if not exists weekly_day     smallint,
  add column if not exists daily_portions integer;

alter table menu_items drop constraint if exists menu_items_explanation_len;
alter table menu_items add constraint menu_items_explanation_len check (explanation is null or char_length(explanation) <= 300);
alter table menu_items drop constraint if exists menu_items_eaten_with_len;
alter table menu_items add constraint menu_items_eaten_with_len check (eaten_with is null or char_length(eaten_with) <= 120);
alter table menu_items drop constraint if exists menu_items_weekly_day_range;
alter table menu_items add constraint menu_items_weekly_day_range check (weekly_day is null or weekly_day between 0 and 6);
alter table menu_items drop constraint if exists menu_items_daily_portions_range;
alter table menu_items add constraint menu_items_daily_portions_range check (daily_portions is null or daily_portions between 1 and 500);

create index if not exists idx_menu_items_weekly_day on menu_items (weekly_day) where weekly_day is not null;

-- Portions left today for the given dishes (only dishes with daily_portions).
create or replace function dish_portions_left(p_item_ids uuid[])
returns table (menu_item_id uuid, portions_left integer)
language sql stable security definer set search_path = public as $$
  select m.id,
         greatest(0, m.daily_portions - coalesce((
           select sum(oi.quantity)::int
           from order_items oi
           join orders o on o.id = oi.order_id
           where oi.menu_item_id = m.id
             and o.status <> 'cancelled'
             and (coalesce(o.scheduled_for, o.created_at) at time zone 'Africa/Casablanca')::date
                 = (now() at time zone 'Africa/Casablanca')::date
         ), 0))
  from menu_items m
  where m.id = any(p_item_ids) and m.daily_portions is not null
$$;

revoke all on function dish_portions_left(uuid[]) from public;
grant execute on function dish_portions_left(uuid[]) to anon, authenticated, service_role;
