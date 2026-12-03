-- Home filters: "Promotions" needs to know which tables have a dish on
-- promotion right now (menu_items.promo_price, migration 20261209).
-- restaurant_listings gains has_promo, added at the end (create or replace
-- view can only append columns).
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
  r.prep_time_max,
  exists (
    select 1 from menu_items m
    where m.restaurant_id = r.id and m.is_available and m.promo_price is not null
  ) as has_promo
from restaurants r
left join subscriptions s
  on s.vendor_id = r.owner_id and s.status = 'active'
left join vendeurs_stats vs
  on vs.restaurant_id = r.id
where r.is_active = true;

grant select on restaurant_listings to anon, authenticated;
