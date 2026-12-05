-- Driver ratings and dish information.
--
-- 1. driver_reviews: after a delivered order, the customer rates the
--    delivery (1-5 stars, quick tags, optional comment). One per order.
--    Read by the customer, the rated driver and the admins; never shown on
--    the restaurant page.
-- 2. menu_items.dietary_tags (halal, vegetarien, vegan, epice) and
--    menu_items.allergens (the main allergens), set by the vendor.

-- ── 1. Driver ratings ───────────────────────────────────────────────

create table if not exists driver_reviews (
  order_id    uuid primary key references orders(id) on delete cascade,
  driver_id   uuid not null references delivery_drivers(id) on delete cascade,
  customer_id uuid not null references profiles(id) on delete cascade,
  rating      int not null check (rating between 1 and 5),
  tags        text[] not null default '{}'
              check (tags <@ array['on_time', 'friendly', 'careful', 'late', 'damaged', 'rude']::text[]),
  comment     text check (comment is null or char_length(comment) <= 500),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index if not exists idx_driver_reviews_driver on driver_reviews (driver_id, created_at desc);

alter table driver_reviews enable row level security;

-- The customer of a delivered order rates its driver (driver_id must match).
drop policy if exists "Client note la livraison" on driver_reviews;
create policy "Client note la livraison"
  on driver_reviews for insert
  with check (
    customer_id = auth.uid()
    and exists (
      select 1 from orders o
      where o.id = order_id and o.customer_id = auth.uid()
        and o.status = 'delivered' and o.driver_id = driver_reviews.driver_id
    )
  );

drop policy if exists "Client modifie sa note" on driver_reviews;
create policy "Client modifie sa note"
  on driver_reviews for update
  using (customer_id = auth.uid())
  with check (customer_id = auth.uid());

drop policy if exists "Client lit sa note" on driver_reviews;
create policy "Client lit sa note"
  on driver_reviews for select using (customer_id = auth.uid());

drop policy if exists "Livreur lit ses notes" on driver_reviews;
create policy "Livreur lit ses notes"
  on driver_reviews for select using (driver_id in (select my_active_driver_ids()));

drop policy if exists "Admin lit les notes livreurs" on driver_reviews;
create policy "Admin lit les notes livreurs"
  on driver_reviews for select using (is_admin());

-- The customer cannot move a rating to another order or driver.
create or replace function guard_driver_review_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.order_id <> old.order_id or new.driver_id <> old.driver_id or new.customer_id <> old.customer_id then
    raise exception 'rating target cannot change' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists guard_driver_review_update on driver_reviews;
create trigger guard_driver_review_update
  before update on driver_reviews
  for each row execute procedure guard_driver_review_update();

-- ── 2. Dish information ─────────────────────────────────────────────

alter table menu_items
  add column if not exists dietary_tags text[] not null default '{}',
  add column if not exists allergens    text[] not null default '{}';

alter table menu_items drop constraint if exists menu_items_dietary_tags_check;
alter table menu_items add constraint menu_items_dietary_tags_check
  check (dietary_tags <@ array['halal', 'vegetarien', 'vegan', 'epice']::text[]);

alter table menu_items drop constraint if exists menu_items_allergens_check;
alter table menu_items add constraint menu_items_allergens_check
  check (allergens <@ array['arachide', 'lait', 'gluten', 'oeuf', 'poisson', 'fruits_de_mer', 'soja', 'fruits_a_coque', 'sesame']::text[]);
