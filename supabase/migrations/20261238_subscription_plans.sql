-- Vendor plans (owner decision, 2026-12-15):
--   Découverte  0 MAD          commission 12 %   10 dishes, no own drivers
--   Pro         249 MAD/month  commission  8 %   own drivers (max 3)
--   Premium     549 MAD/month  commission  5 %   own drivers unlimited
--   Yearly = 10 months (2 months free). New tables get 1 month of Pro
--   when they are first verified.
-- All figures live in platform_settings, editable by the admin.
--
-- Commission:
--   - card orders: kept back when the vendor's wallet is credited (as before,
--     but at the plan's rate);
--   - cash orders: the driver pays the restaurant at pickup, the customer
--     pays the driver; the restaurant then OWES the commission. It is
--     written to the wallet as a negative 'commission' line when the order
--     is delivered, so the balance shows what is owed. Card credits pay it
--     back on their own; otherwise the admin records a 'settlement' when the
--     restaurant pays (admin_record_settlement).

-- ─── Settings ────────────────────────────────────────────────────────────────
alter table platform_settings
  add column if not exists plan_commission_free_pct    numeric(5,2)  not null default 12,
  add column if not exists plan_commission_pro_pct     numeric(5,2)  not null default 8,
  add column if not exists plan_commission_premium_pct numeric(5,2)  not null default 5,
  add column if not exists plan_price_pro              numeric(10,2) not null default 249,
  add column if not exists plan_price_premium          numeric(10,2) not null default 549,
  add column if not exists plan_price_pro_year         numeric(10,2) not null default 2490,
  add column if not exists plan_price_premium_year     numeric(10,2) not null default 5490,
  add column if not exists plan_trial_days             int           not null default 30,
  add column if not exists plan_free_max_dishes        int           not null default 10,
  add column if not exists plan_pro_max_own_drivers    int           not null default 3;

-- ─── Subscriptions: trial, billing period ────────────────────────────────────
alter table subscriptions drop constraint if exists subscriptions_status_check;
alter table subscriptions add constraint subscriptions_status_check
  check (status in ('active', 'trial', 'expired', 'cancelled'));
alter table subscriptions
  add column if not exists billing_period text not null default 'month' check (billing_period in ('month', 'year')),
  add column if not exists trial_used_at  timestamptz;

alter table subscription_payments
  add column if not exists billing_period text not null default 'month' check (billing_period in ('month', 'year'));

-- The plan in force: a paid or trial plan until it expires, else Découverte.
create or replace function effective_plan(p_vendor uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select s.plan from subscriptions s
    where s.vendor_id = p_vendor
      and s.status in ('active', 'trial')
      and (s.expires_at is null or s.expires_at > now())
  ), 'free');
$$;
grant execute on function effective_plan(uuid) to anon, authenticated;

-- Commission rate of a restaurant (its owner's plan).
create or replace function plan_commission_pct(p_restaurant uuid)
returns numeric language sql stable security definer set search_path = public as $$
  select case effective_plan(r.owner_id)
           when 'premium' then ps.plan_commission_premium_pct
           when 'pro'     then ps.plan_commission_pro_pct
           else ps.plan_commission_free_pct
         end
  from restaurants r, platform_settings ps
  where r.id = p_restaurant and ps.id = 1;
$$;

-- ─── Wallet: commission lines and settlements ───────────────────────────────
alter table wallet_transactions drop constraint if exists wallet_transactions_type_check;
alter table wallet_transactions add constraint wallet_transactions_type_check
  check (type in ('credit', 'commission', 'settlement'));

-- Card orders: credit the vendor, minus the plan's commission.
create or replace function credit_wallet_on_paid_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pct        numeric;
  gross      numeric;
  commission numeric;
begin
  if new.payment_status = 'paid'
     and old.payment_status is distinct from 'paid'
     and new.payment_method = 'card'
     and new.restaurant_id is not null then

    pct := coalesce(plan_commission_pct(new.restaurant_id), 0);
    gross := coalesce(new.vendor_subtotal, new.subtotal, 0);
    commission := round(gross * pct / 100.0, 2);

    insert into wallet_transactions
      (restaurant_id, order_id, type, amount, gross_amount, commission_amount, commission_pct, description)
    values
      (new.restaurant_id, new.id, 'credit', gross - commission, gross, commission, pct,
       'Commande #' || left(new.id::text, 8) || ' — payée par carte')
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

-- Cash orders: the commission is owed once the order is delivered.
create or replace function charge_commission_on_cash_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pct        numeric;
  gross      numeric;
  commission numeric;
begin
  if new.status = 'delivered'
     and old.status is distinct from 'delivered'
     and coalesce(new.payment_method, 'cash_on_delivery') <> 'card'
     and new.restaurant_id is not null then

    pct := coalesce(plan_commission_pct(new.restaurant_id), 0);
    gross := coalesce(new.vendor_subtotal, new.subtotal, 0);
    commission := round(gross * pct / 100.0, 2);
    if commission <= 0 then
      return new;
    end if;

    insert into wallet_transactions
      (restaurant_id, order_id, type, amount, gross_amount, commission_amount, commission_pct, description)
    values
      (new.restaurant_id, new.id, 'commission', -commission, gross, commission, pct,
       'Commission commande #' || left(new.id::text, 8) || ' — payée en espèces')
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists on_cash_order_commission on orders;
create trigger on_cash_order_commission
  after update of status on orders
  for each row execute function charge_commission_on_cash_order();

-- The admin records what a restaurant paid towards its commissions.
create or replace function admin_record_settlement(p_restaurant uuid, p_amount numeric, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'amount must be positive' using errcode = 'check_violation';
  end if;
  insert into wallet_transactions (restaurant_id, order_id, type, amount, description)
  values (p_restaurant, null, 'settlement', round(p_amount, 2),
          coalesce(nullif(trim(p_note), ''), 'Règlement des commissions'));
end;
$$;
revoke all on function admin_record_settlement(uuid, numeric, text) from public, anon;
grant execute on function admin_record_settlement(uuid, numeric, text) to authenticated;

-- Balance = every line (credits, minus commissions, plus settlements) minus
-- withdrawals. Negative = what the restaurant owes. Same columns as before,
-- plus the commission totals and the amount owed at the end.
create or replace view restaurant_wallets
  with (security_invoker = true) as
select
  r.id       as restaurant_id,
  r.owner_id as owner_id,
  r.name     as restaurant_name,
  coalesce(c.credited, 0)                                as total_credited,
  coalesce(w.paid_total, 0)                              as total_withdrawn,
  coalesce(w.pending_total, 0)                           as pending_withdrawals,
  coalesce(c.total, 0) - coalesce(w.paid_total, 0)
    - coalesce(w.pending_total, 0)                       as available_balance,
  coalesce(c.cash_commissions, 0)                        as cash_commissions,
  coalesce(c.settled, 0)                                 as total_settled,
  greatest(0, -(coalesce(c.total, 0) - coalesce(w.paid_total, 0)
    - coalesce(w.pending_total, 0)))                     as amount_owed
from restaurants r
left join (
  select restaurant_id,
    sum(amount)                                       as total,
    sum(amount)  filter (where type = 'credit')       as credited,
    -sum(amount) filter (where type = 'commission')   as cash_commissions,
    sum(amount)  filter (where type = 'settlement')   as settled
  from wallet_transactions
  group by restaurant_id
) c on c.restaurant_id = r.id
left join (
  select restaurant_id,
    sum(amount) filter (where status = 'paid')                    as paid_total,
    sum(amount) filter (where status in ('pending','approved'))   as pending_total
  from withdrawals
  group by restaurant_id
) w on w.restaurant_id = r.id;

grant select on restaurant_wallets to authenticated;

-- ─── One month of Pro when a table is first verified ────────────────────────
create or replace function start_pro_trial_on_verification()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  days int;
begin
  if new.is_verified and not coalesce(old.is_verified, false) and new.owner_id is not null then
    select plan_trial_days into days from platform_settings where id = 1;
    days := coalesce(days, 30);
    if days <= 0 then
      return new;
    end if;

    insert into subscriptions (vendor_id, plan, status)
    values (new.owner_id, 'free', 'active')
    on conflict (vendor_id) do nothing;

    -- Only once, and never over a plan already paid for.
    update subscriptions
    set plan = 'pro', status = 'trial', billing_period = 'month',
        started_at = now(), expires_at = now() + make_interval(days => days),
        trial_used_at = now()
    where vendor_id = new.owner_id
      and trial_used_at is null
      and effective_plan(new.owner_id) = 'free';
  end if;
  return new;
end;
$$;

drop trigger if exists on_restaurant_verified_trial on restaurants;
create trigger on_restaurant_verified_trial
  after update of is_verified on restaurants
  for each row execute function start_pro_trial_on_verification();

-- ─── Limits checked by the database ─────────────────────────────────────────
-- Découverte: at most plan_free_max_dishes dishes.
create or replace function enforce_plan_dish_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owner uuid;
  max_dishes int;
  n int;
begin
  select owner_id into owner from restaurants where id = new.restaurant_id;
  if owner is null or effective_plan(owner) <> 'free' then
    return new;
  end if;
  select plan_free_max_dishes into max_dishes from platform_settings where id = 1;
  select count(*) into n from menu_items where restaurant_id = new.restaurant_id;
  if n >= coalesce(max_dishes, 10) then
    raise exception 'plan_dish_limit: % dishes on the free plan', coalesce(max_dishes, 10) using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists menu_items_plan_limit on menu_items;
create trigger menu_items_plan_limit
  before insert on menu_items
  for each row execute function enforce_plan_dish_limit();

-- Own drivers: none on Découverte, plan_pro_max_own_drivers on Pro.
create or replace function enforce_plan_driver_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  owner uuid;
  plan text;
  max_drivers int;
  n int;
begin
  if new.type <> 'restaurant' or new.restaurant_id is null then
    return new;
  end if;
  select owner_id into owner from restaurants where id = new.restaurant_id;
  plan := effective_plan(owner);
  if plan = 'premium' then
    return new;
  end if;
  if plan = 'free' then
    raise exception 'plan_no_own_drivers: own drivers need the Pro plan' using errcode = 'check_violation';
  end if;
  select plan_pro_max_own_drivers into max_drivers from platform_settings where id = 1;
  select count(*) into n from delivery_drivers where restaurant_id = new.restaurant_id and type = 'restaurant';
  if n >= coalesce(max_drivers, 3) then
    raise exception 'plan_driver_limit: % own drivers on the Pro plan', coalesce(max_drivers, 3) using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists delivery_drivers_plan_limit on delivery_drivers;
create trigger delivery_drivers_plan_limit
  before insert on delivery_drivers
  for each row execute function enforce_plan_driver_limit();

-- ─── Listings rank by the plan in force (not an expired one) ────────────────
create or replace view restaurant_listings as
select
  r.id, r.owner_id, r.type, r.name, r.cuisine, r.cuisine_label, r.flag, r.emoji, r.gradient,
  r.location, r.address, r.description, r.hours, r.phone, r.whatsapp, r.instagram, r.image_url,
  r.is_verified, r.is_active, r.is_open, r.is_home_featured,
  r.latitude, r.longitude, r.prep_time_min, r.created_at,
  effective_plan(r.owner_id)::text as plan,
  coalesce(vs.review_count, 0)   as reviews,
  vs.avg_rating                  as rating,
  case effective_plan(r.owner_id)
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
left join vendeurs_stats vs
  on vs.restaurant_id = r.id
where r.is_active = true;

grant select on restaurant_listings to anon, authenticated;
