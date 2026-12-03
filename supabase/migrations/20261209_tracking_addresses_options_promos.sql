-- Customer features for the pilot:
--   1. live tracking: the customer reads the driver's position for their own order
--   2. saved delivery addresses
--   3. dish options (size, side, drink…) chosen when ordering
--   4. promo price on a dish (set by the vendor)
--   5. promo codes (platform discounts, incl. first order) applied by create-order

-- ── 1. Live tracking ────────────────────────────────────────────────────────
-- delivery_drivers rows are private (20261207). The customer of an order in
-- progress gets only what the map needs: the driver's last position, the
-- restaurant and the delivery point. Nothing once delivered or cancelled.
create or replace function order_tracking(p_order_id uuid)
returns table (
  driver_lat numeric,
  driver_lng numeric,
  driver_updated_at timestamptz,
  restaurant_lat numeric,
  restaurant_lng numeric,
  delivery_lat numeric,
  delivery_lng numeric
)
language sql
stable
security definer
set search_path = public
as $$
  select
    case when o.status in ('confirmed', 'preparing', 'ready') then d.current_lat end,
    case when o.status in ('confirmed', 'preparing', 'ready') then d.current_lng end,
    case when o.status in ('confirmed', 'preparing', 'ready') then d.location_updated_at end,
    r.latitude, r.longitude,
    o.delivery_lat, o.delivery_lng
  from orders o
  join restaurants r on r.id = o.restaurant_id
  left join delivery_drivers d on d.id = o.driver_id
  where o.id = p_order_id
    and o.customer_id = auth.uid()
    and o.delivery_mode = 'delivery';
$$;

revoke all on function order_tracking(uuid) from public, anon;
grant execute on function order_tracking(uuid) to authenticated;

-- ── 2. Saved addresses ──────────────────────────────────────────────────────
create table if not exists customer_addresses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade default auth.uid(),
  label       text not null check (char_length(label) between 1 and 40),
  address     text not null check (char_length(address) between 3 and 500),
  latitude    numeric(10,7),
  longitude   numeric(10,7),
  zone        text,
  created_at  timestamptz not null default now()
);
create index if not exists customer_addresses_user_idx on customer_addresses(user_id, created_at desc);

alter table customer_addresses enable row level security;
drop policy if exists "Client gère ses adresses" on customer_addresses;
create policy "Client gère ses adresses" on customer_addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ── 3. Dish options ─────────────────────────────────────────────────────────
create table if not exists menu_option_groups (
  id            uuid primary key default gen_random_uuid(),
  menu_item_id  uuid not null references menu_items(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  -- min_select 0 = optional; max_select 1 = single choice.
  min_select    int not null default 0 check (min_select between 0 and 20),
  max_select    int not null default 1 check (max_select between 1 and 20),
  position      int not null default 0,
  created_at    timestamptz not null default now(),
  check (min_select <= max_select)
);
create index if not exists menu_option_groups_item_idx on menu_option_groups(menu_item_id, position);

create table if not exists menu_options (
  id            uuid primary key default gen_random_uuid(),
  group_id      uuid not null references menu_option_groups(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  price_delta   numeric(10,2) not null default 0 check (price_delta between 0 and 10000),
  is_available  boolean not null default true,
  position      int not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists menu_options_group_idx on menu_options(group_id, position);

alter table menu_option_groups enable row level security;
alter table menu_options enable row level security;

drop policy if exists "Public lit les groupes d'options" on menu_option_groups;
create policy "Public lit les groupes d'options" on menu_option_groups
  for select using (true);
drop policy if exists "Vendeur gère ses groupes d'options" on menu_option_groups;
create policy "Vendeur gère ses groupes d'options" on menu_option_groups
  for all
  using (exists (select 1 from menu_items m join restaurants r on r.id = m.restaurant_id
                 where m.id = menu_item_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from menu_items m join restaurants r on r.id = m.restaurant_id
                      where m.id = menu_item_id and r.owner_id = auth.uid()));

drop policy if exists "Public lit les options" on menu_options;
create policy "Public lit les options" on menu_options
  for select using (true);
drop policy if exists "Vendeur gère ses options" on menu_options;
create policy "Vendeur gère ses options" on menu_options
  for all
  using (exists (select 1 from menu_option_groups g join menu_items m on m.id = g.menu_item_id
                 join restaurants r on r.id = m.restaurant_id
                 where g.id = group_id and r.owner_id = auth.uid()))
  with check (exists (select 1 from menu_option_groups g join menu_items m on m.id = g.menu_item_id
                      join restaurants r on r.id = m.restaurant_id
                      where g.id = group_id and r.owner_id = auth.uid()));

-- What was chosen, frozen on the order line: [{ "id": "<menu_options.id>", "group": "Taille", "name": "Grande", "price": 10 }]
alter table order_items add column if not exists options jsonb not null default '[]'::jsonb;

-- ── 4. Promo price on a dish ────────────────────────────────────────────────
alter table menu_items add column if not exists promo_price numeric(10,2);
alter table menu_items drop constraint if exists menu_items_promo_price_check;
alter table menu_items add constraint menu_items_promo_price_check
  check (promo_price is null or (promo_price >= 0 and promo_price < price));

-- ── 5. Promo codes ──────────────────────────────────────────────────────────
-- Platform discounts: the vendor is still paid on the subtotal (the wallet
-- commission trigger uses orders.subtotal); the discount lowers the total.
create table if not exists promo_codes (
  code              text primary key check (code = upper(code) and char_length(code) between 3 and 30),
  description       text,
  kind              text not null check (kind in ('percent', 'fixed', 'free_delivery')),
  value             numeric(10,2) not null default 0 check (value >= 0),
  max_discount      numeric(10,2) check (max_discount is null or max_discount > 0),
  min_subtotal      numeric(10,2) not null default 0 check (min_subtotal >= 0),
  first_order_only  boolean not null default false,
  restaurant_id     uuid references restaurants(id) on delete cascade,
  starts_at         timestamptz,
  ends_at           timestamptz,
  max_uses          int check (max_uses is null or max_uses > 0),
  per_user_limit    int not null default 1 check (per_user_limit > 0),
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  check (kind <> 'percent' or value between 1 and 100)
);

create table if not exists promo_redemptions (
  order_id    uuid primary key references orders(id) on delete cascade,
  code        text not null references promo_codes(code) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  discount    numeric(10,2) not null,
  created_at  timestamptz not null default now()
);
create index if not exists promo_redemptions_code_idx on promo_redemptions(code, user_id);

alter table promo_codes enable row level security;
alter table promo_redemptions enable row level security;
drop policy if exists "Admin gère les codes promo" on promo_codes;
create policy "Admin gère les codes promo" on promo_codes
  for all using (is_admin()) with check (is_admin());
drop policy if exists "Admin lit les utilisations" on promo_redemptions;
create policy "Admin lit les utilisations" on promo_redemptions
  for select using (is_admin());

alter table orders add column if not exists discount numeric(10,2) not null default 0;
alter table orders add column if not exists promo_code text;

-- The one rule, used by the checkout preview and by create-order.
-- Cancelled orders do not count (not as a first order, not as a use).
create or replace function evaluate_promo(
  p_code text, p_user_id uuid, p_restaurant_id uuid, p_subtotal numeric, p_delivery_fee numeric
)
returns table (ok boolean, reason text, code text, discount numeric)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  p promo_codes%rowtype;
  used_total int;
  used_by_user int;
  amount numeric;
begin
  select * into p from promo_codes where promo_codes.code = upper(trim(p_code));
  if not found or not p.is_active then
    return query select false, 'invalid', null::text, 0::numeric; return;
  end if;
  if (p.starts_at is not null and now() < p.starts_at) or (p.ends_at is not null and now() > p.ends_at) then
    return query select false, 'expired', p.code, 0::numeric; return;
  end if;
  if p.restaurant_id is not null and p.restaurant_id is distinct from p_restaurant_id then
    return query select false, 'restaurant', p.code, 0::numeric; return;
  end if;
  if coalesce(p_subtotal, 0) < p.min_subtotal then
    return query select false, 'min_subtotal', p.code, 0::numeric; return;
  end if;

  select count(*) into used_total
    from promo_redemptions pr join orders o on o.id = pr.order_id
    where pr.code = p.code and o.status <> 'cancelled';
  if p.max_uses is not null and used_total >= p.max_uses then
    return query select false, 'exhausted', p.code, 0::numeric; return;
  end if;
  select count(*) into used_by_user
    from promo_redemptions pr join orders o on o.id = pr.order_id
    where pr.code = p.code and pr.user_id = p_user_id and o.status <> 'cancelled';
  if used_by_user >= p.per_user_limit then
    return query select false, 'already_used', p.code, 0::numeric; return;
  end if;
  if p.first_order_only and exists (
    select 1 from orders o where o.customer_id = p_user_id and o.status <> 'cancelled'
  ) then
    return query select false, 'first_order', p.code, 0::numeric; return;
  end if;

  amount := case p.kind
    when 'percent' then round(coalesce(p_subtotal, 0) * p.value / 100.0, 2)
    when 'fixed' then p.value
    else coalesce(p_delivery_fee, 0)
  end;
  if p.max_discount is not null then amount := least(amount, p.max_discount); end if;
  amount := greatest(0, least(amount, coalesce(p_subtotal, 0) + coalesce(p_delivery_fee, 0)));
  return query select true, null::text, p.code, amount;
end;
$$;

revoke all on function evaluate_promo(text, uuid, uuid, numeric, numeric) from public, anon, authenticated;
grant execute on function evaluate_promo(text, uuid, uuid, numeric, numeric) to service_role;

-- Checkout preview for the signed-in customer (create-order recomputes it).
create or replace function preview_promo(p_code text, p_restaurant_id uuid, p_subtotal numeric, p_delivery_fee numeric)
returns table (ok boolean, reason text, code text, discount numeric)
language sql
stable
security definer
set search_path = public
as $$
  select * from evaluate_promo(p_code, auth.uid(), p_restaurant_id, p_subtotal, p_delivery_fee);
$$;

revoke all on function preview_promo(text, uuid, numeric, numeric) from public, anon;
grant execute on function preview_promo(text, uuid, numeric, numeric) to authenticated;
