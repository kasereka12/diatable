-- Partner trust (drivers and home cooks) and customer pricing.
--
-- 1. Pricing: the customer pays a flat delivery fee (default 15 DH). The
--    driver is still paid the real distance fee (orders.driver_fee). The gap
--    is funded by an admin markup on every dish (menu_items.price is the
--    customer price, computed from vendor_price) and by a service fee
--    (orders.service_fee). Vendors keep earning on their own price
--    (orders.vendor_subtotal, used by the wallet credit).
-- 2. Identity documents (CIN recto/verso + selfie) for drivers and home cooks.
-- 3. Deposit ("caution"): amount set by the admin per role, paid to one of
--    the admin's accounts, proof uploaded, validated by the admin.
--    Retentions (e.g. 2 % for a driver fault, 40 % for a food poisoning)
--    are applied by the admin with a reason; refunds when the partner stops.
-- 4. Rules ("conditions") accepted by version, per role.
-- 5. Readiness: when `enforce_partner_checks` is on, a driver cannot go
--    available and a home cook cannot open until identity is approved, the
--    deposit is at least `deposit_min_pct` % of the amount and the current
--    rules are accepted. Off by default, so nobody is blocked before the
--    admin has entered the accounts.

-- ─── Settings ────────────────────────────────────────────────────────────────
alter table platform_settings
  add column if not exists customer_delivery_fee   numeric(10,2) not null default 15,
  add column if not exists dish_markup_pct         numeric(5,2)  not null default 0,
  add column if not exists service_fee_min         numeric(10,2) not null default 0,
  add column if not exists driver_deposit_amount   numeric(10,2) not null default 500,
  add column if not exists homecook_deposit_amount numeric(10,2) not null default 500,
  add column if not exists deposit_min_pct         numeric(5,2)  not null default 80,
  add column if not exists driver_terms_version    int           not null default 1,
  add column if not exists homecook_terms_version  int           not null default 1,
  add column if not exists enforce_partner_checks  boolean       not null default false;

-- ─── Dish prices: vendor price -> customer price ─────────────────────────────
alter table menu_items add column if not exists vendor_price numeric(10,2);
update menu_items set vendor_price = price where vendor_price is null;

create or replace function customer_dish_price(p_vendor_price numeric)
returns numeric language sql stable set search_path = public as $$
  select case
    when p_vendor_price is null then null
    when coalesce((select dish_markup_pct from platform_settings where id = 1), 0) <= 0 then p_vendor_price
    else round(p_vendor_price * (1 + (select dish_markup_pct from platform_settings where id = 1) / 100.0))
  end
$$;

-- The vendor writes vendor_price (new apps) or price (older apps: taken as
-- the vendor's price). price is always recomputed, except while the admin
-- reprices everything (then vendor_price is unchanged and price is set here).
create or replace function apply_dish_markup()
returns trigger language plpgsql set search_path = public as $$
begin
  if current_setting('diatable.repricing', true) = 'on' then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.vendor_price := coalesce(new.vendor_price, new.price);
  elsif new.vendor_price is distinct from old.vendor_price then
    null; -- vendor changed their price
  elsif new.price is distinct from old.price then
    new.vendor_price := new.price;
  end if;
  new.price := customer_dish_price(new.vendor_price);
  return new;
end;
$$;

drop trigger if exists menu_items_markup on menu_items;
create trigger menu_items_markup
  before insert or update of price, vendor_price on menu_items
  for each row execute function apply_dish_markup();

create or replace function reprice_menu_on_markup_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.dish_markup_pct is distinct from old.dish_markup_pct then
    perform set_config('diatable.repricing', 'on', true);
    update menu_items set price = customer_dish_price(vendor_price) where vendor_price is not null;
    perform set_config('diatable.repricing', 'off', true);
  end if;
  return new;
end;
$$;

drop trigger if exists platform_settings_reprice on platform_settings;
create trigger platform_settings_reprice
  after update of dish_markup_pct on platform_settings
  for each row execute function reprice_menu_on_markup_change();

-- ─── Orders: fee split ───────────────────────────────────────────────────────
alter table orders
  add column if not exists service_fee     numeric(10,2) not null default 0,
  add column if not exists driver_fee      numeric(10,2),
  add column if not exists vendor_subtotal numeric(10,2);

-- Vendor wallet: credit on the vendor's own prices.
create or replace function credit_wallet_on_paid_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  pct        numeric;
  gross      numeric;
  commission numeric;
  net        numeric;
begin
  if new.payment_status = 'paid'
     and old.payment_status is distinct from 'paid'
     and new.payment_method = 'card'
     and new.restaurant_id is not null then

    select commission_pct into pct from platform_settings where id = 1;
    pct := coalesce(pct, 0);
    gross := coalesce(new.vendor_subtotal, new.subtotal, 0);
    commission := round(gross * pct / 100.0, 2);
    net := gross - commission;

    insert into wallet_transactions
      (restaurant_id, order_id, type, amount, gross_amount, commission_amount, commission_pct, description)
    values
      (new.restaurant_id, new.id, 'credit', net, gross, commission, pct,
       'Commande #' || left(new.id::text, 8) || ' — payée par carte')
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

-- ─── Drivers: moto only, registration card ──────────────────────────────────
alter table delivery_drivers add column if not exists registration_photo_url text;

create or replace function drivers_moto_only()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.type = 'external' and coalesce(new.vehicle_type, 'moto') <> 'moto' then
    raise exception 'moto_only' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists delivery_drivers_moto_only on delivery_drivers;
create trigger delivery_drivers_moto_only
  before insert or update of vehicle_type on delivery_drivers
  for each row execute function drivers_moto_only();

-- ─── Identity documents ─────────────────────────────────────────────────────
create table if not exists identity_documents (
  profile_id    uuid primary key references profiles(id) on delete cascade,
  id_number     text,
  front_path    text,
  back_path     text,
  selfie_path   text,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  submitted_at  timestamptz not null default now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid references profiles(id) on delete set null
);

alter table identity_documents enable row level security;

drop policy if exists "identity_own_read" on identity_documents;
create policy "identity_own_read" on identity_documents
  for select using (profile_id = auth.uid() or is_admin());

drop policy if exists "identity_admin_write" on identity_documents;
create policy "identity_admin_write" on identity_documents
  for update using (is_admin());

-- The partner submits (or resubmits) through this function: status goes
-- back to pending, the admin's review fields are cleared.
create or replace function submit_identity(p_id_number text, p_front text, p_back text, p_selfie text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if coalesce(p_front, '') = '' or coalesce(p_back, '') = '' or coalesce(p_selfie, '') = '' then
    raise exception 'missing_documents';
  end if;
  insert into identity_documents (profile_id, id_number, front_path, back_path, selfie_path, status, submitted_at)
  values (auth.uid(), nullif(trim(p_id_number), ''), p_front, p_back, p_selfie, 'pending', now())
  on conflict (profile_id) do update set
    id_number = excluded.id_number, front_path = excluded.front_path, back_path = excluded.back_path,
    selfie_path = excluded.selfie_path, status = 'pending', reject_reason = null,
    submitted_at = now(), reviewed_at = null, reviewed_by = null;
end;
$$;

-- ─── Deposit accounts (where to pay) ────────────────────────────────────────
create table if not exists deposit_accounts (
  id         uuid primary key default gen_random_uuid(),
  label      text not null,          -- "Attijariwafa bank", "Cash Plus"…
  holder     text not null,          -- account holder / beneficiary
  number     text not null,          -- RIB, account or phone number
  note       text,
  is_active  boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

alter table deposit_accounts enable row level security;

drop policy if exists "deposit_accounts_read" on deposit_accounts;
create policy "deposit_accounts_read" on deposit_accounts
  for select using (auth.role() = 'authenticated' and (is_active or is_admin()));

drop policy if exists "deposit_accounts_admin" on deposit_accounts;
create policy "deposit_accounts_admin" on deposit_accounts
  for all using (is_admin()) with check (is_admin());

-- ─── Deposits (payments declared by the partner) ────────────────────────────
create table if not exists partner_deposits (
  id            uuid primary key default gen_random_uuid(),
  profile_id    uuid not null references profiles(id) on delete cascade,
  role          text not null check (role in ('driver', 'homecook')),
  amount        numeric(10,2) not null check (amount > 0),
  reference     text not null,
  proof_path    text not null,
  account_id    uuid references deposit_accounts(id) on delete set null,
  status        text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reject_reason text,
  created_at    timestamptz not null default now(),
  reviewed_at   timestamptz,
  reviewed_by   uuid references profiles(id) on delete set null
);

create index if not exists partner_deposits_profile on partner_deposits (profile_id, created_at desc);

alter table partner_deposits enable row level security;

drop policy if exists "partner_deposits_read" on partner_deposits;
create policy "partner_deposits_read" on partner_deposits
  for select using (profile_id = auth.uid() or is_admin());

drop policy if exists "partner_deposits_insert" on partner_deposits;
create policy "partner_deposits_insert" on partner_deposits
  for insert with check (profile_id = auth.uid() and status = 'pending' and reviewed_at is null);

-- ─── Movements (the deposit balance) ────────────────────────────────────────
create table if not exists deposit_movements (
  id          uuid primary key default gen_random_uuid(),
  profile_id  uuid not null references profiles(id) on delete cascade,
  role        text not null check (role in ('driver', 'homecook')),
  kind        text not null check (kind in ('deposit', 'retention', 'refund', 'adjustment')),
  amount      numeric(10,2) not null,   -- signed: + deposit, − retention / refund
  reason      text,
  reason_code text,                     -- e.g. 'fault', 'food_poisoning'
  deposit_id  uuid references partner_deposits(id) on delete set null,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists deposit_movements_profile on deposit_movements (profile_id, role, created_at desc);

alter table deposit_movements enable row level security;

drop policy if exists "deposit_movements_read" on deposit_movements;
create policy "deposit_movements_read" on deposit_movements
  for select using (profile_id = auth.uid() or is_admin());

create or replace function deposit_balance(p_profile uuid, p_role text)
returns numeric language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0) from deposit_movements where profile_id = p_profile and role = p_role
$$;

-- ─── Refund requests ────────────────────────────────────────────────────────
create table if not exists deposit_refunds (
  id           uuid primary key default gen_random_uuid(),
  profile_id   uuid not null references profiles(id) on delete cascade,
  role         text not null check (role in ('driver', 'homecook')),
  status       text not null default 'requested' check (status in ('requested', 'paid', 'cancelled')),
  amount       numeric(10,2),
  created_at   timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references profiles(id) on delete set null
);

alter table deposit_refunds enable row level security;

drop policy if exists "deposit_refunds_read" on deposit_refunds;
create policy "deposit_refunds_read" on deposit_refunds
  for select using (profile_id = auth.uid() or is_admin());

drop policy if exists "deposit_refunds_insert" on deposit_refunds;
create policy "deposit_refunds_insert" on deposit_refunds
  for insert with check (profile_id = auth.uid() and status = 'requested');

-- ─── Rules acceptance ───────────────────────────────────────────────────────
create table if not exists terms_acceptances (
  profile_id  uuid not null references profiles(id) on delete cascade,
  role        text not null check (role in ('driver', 'homecook')),
  version     int  not null,
  accepted_at timestamptz not null default now(),
  primary key (profile_id, role, version)
);

alter table terms_acceptances enable row level security;

drop policy if exists "terms_read" on terms_acceptances;
create policy "terms_read" on terms_acceptances
  for select using (profile_id = auth.uid() or is_admin());

drop policy if exists "terms_insert" on terms_acceptances;
create policy "terms_insert" on terms_acceptances
  for insert with check (profile_id = auth.uid());

-- ─── Readiness ──────────────────────────────────────────────────────────────
-- One row per check, for the partner's checklist and for the guards.
create or replace function partner_status(p_role text, p_profile uuid default null)
returns table (
  identity_status text,
  deposit_required numeric,
  deposit_balance numeric,
  deposit_min numeric,
  deposit_pending boolean,
  terms_version int,
  terms_accepted boolean,
  enforced boolean,
  ready boolean
) language plpgsql stable security definer set search_path = public as $$
declare
  who uuid := coalesce(p_profile, auth.uid());
  s platform_settings%rowtype;
  req numeric;
  ver int;
begin
  if who is null or (p_profile is not null and p_profile <> auth.uid() and not is_admin()) then
    raise exception 'forbidden';
  end if;
  select * into s from platform_settings where id = 1;
  req := case when p_role = 'driver' then s.driver_deposit_amount else s.homecook_deposit_amount end;
  ver := case when p_role = 'driver' then s.driver_terms_version else s.homecook_terms_version end;

  identity_status := coalesce((select i.status from identity_documents i where i.profile_id = who), 'missing');
  deposit_required := req;
  deposit_balance := public.deposit_balance(who, p_role);
  deposit_min := round(req * s.deposit_min_pct / 100.0, 2);
  deposit_pending := exists (select 1 from partner_deposits d where d.profile_id = who and d.role = p_role and d.status = 'pending');
  terms_version := ver;
  terms_accepted := exists (select 1 from terms_acceptances t where t.profile_id = who and t.role = p_role and t.version = ver);
  enforced := s.enforce_partner_checks;
  ready := identity_status = 'approved' and deposit_balance >= deposit_min and terms_accepted;
  return next;
end;
$$;

create or replace function partner_is_ready(p_profile uuid, p_role text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  s platform_settings%rowtype;
  req numeric;
  ver int;
begin
  select * into s from platform_settings where id = 1;
  if not coalesce(s.enforce_partner_checks, false) then return true; end if;
  if p_profile is null then return true; end if;
  req := case when p_role = 'driver' then s.driver_deposit_amount else s.homecook_deposit_amount end;
  ver := case when p_role = 'driver' then s.driver_terms_version else s.homecook_terms_version end;
  return exists (select 1 from identity_documents i where i.profile_id = p_profile and i.status = 'approved')
     and public.deposit_balance(p_profile, p_role) >= round(req * s.deposit_min_pct / 100.0, 2)
     and exists (select 1 from terms_acceptances t where t.profile_id = p_profile and t.role = p_role and t.version = ver);
end;
$$;

-- Guards: a driver going available, a home cook opening.
create or replace function guard_driver_ready()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.is_available and not coalesce(old.is_available, false)
     and new.type = 'external' and not is_admin()
     and not partner_is_ready(new.profile_id, 'driver') then
    raise exception 'partner_not_ready' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists delivery_drivers_ready on delivery_drivers;
create trigger delivery_drivers_ready
  before update of is_available on delivery_drivers
  for each row execute function guard_driver_ready();

create or replace function guard_homecook_ready()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.type = 'homecook' and new.is_open and not coalesce(old.is_open, false)
     and not is_admin()
     and not partner_is_ready(new.owner_id, 'homecook') then
    raise exception 'partner_not_ready' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists restaurants_homecook_ready on restaurants;
create trigger restaurants_homecook_ready
  before update of is_open on restaurants
  for each row execute function guard_homecook_ready();

-- ─── Admin actions ──────────────────────────────────────────────────────────
create or replace function admin_review_identity(p_profile uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  update identity_documents
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else nullif(trim(p_reason), '') end,
         reviewed_at = now(), reviewed_by = auth.uid()
   where profile_id = p_profile;
  insert into notifications (user_id, type, title, body, link)
  values (p_profile, 'system',
    case when p_approve then 'Identité validée' else 'Identité refusée' end,
    case when p_approve then 'Votre pièce d''identité a été validée.'
         else coalesce('Motif : ' || nullif(trim(p_reason), ''), 'Merci d''envoyer à nouveau vos documents.') end,
    null);
end;
$$;

create or replace function admin_review_deposit(p_deposit uuid, p_approve boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare d partner_deposits%rowtype;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into d from partner_deposits where id = p_deposit for update;
  if not found or d.status <> 'pending' then raise exception 'not_pending'; end if;
  update partner_deposits
     set status = case when p_approve then 'approved' else 'rejected' end,
         reject_reason = case when p_approve then null else nullif(trim(p_reason), '') end,
         reviewed_at = now(), reviewed_by = auth.uid()
   where id = p_deposit;
  if p_approve then
    insert into deposit_movements (profile_id, role, kind, amount, reason, deposit_id, created_by)
    values (d.profile_id, d.role, 'deposit', d.amount, 'Dépôt réf. ' || d.reference, d.id, auth.uid());
  end if;
  insert into notifications (user_id, type, title, body, link)
  values (d.profile_id, 'system',
    case when p_approve then 'Caution validée' else 'Dépôt refusé' end,
    case when p_approve then d.amount || ' DH ajoutés à votre caution.'
         else coalesce('Motif : ' || nullif(trim(p_reason), ''), 'Vérifiez la référence et la photo du reçu.') end,
    null);
end;
$$;

-- Retention: p_pct % of the role's deposit amount, with a reason. A second
-- food poisoning (or p_suspend) also suspends the partner.
create or replace function admin_apply_retention(
  p_profile uuid, p_role text, p_pct numeric, p_reason text,
  p_reason_code text default 'fault', p_suspend boolean default false
) returns numeric language plpgsql security definer set search_path = public as $$
declare
  s platform_settings%rowtype;
  amt numeric;
  previous int;
  suspend boolean := p_suspend;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required'; end if;
  if p_pct <= 0 or p_pct > 100 then raise exception 'bad_pct'; end if;
  select * into s from platform_settings where id = 1;
  amt := round((case when p_role = 'driver' then s.driver_deposit_amount else s.homecook_deposit_amount end) * p_pct / 100.0, 2);

  if p_reason_code = 'food_poisoning' then
    select count(*) into previous from deposit_movements
     where profile_id = p_profile and role = p_role and reason_code = 'food_poisoning';
    if previous >= 1 then suspend := true; end if;
  end if;

  insert into deposit_movements (profile_id, role, kind, amount, reason, reason_code, created_by)
  values (p_profile, p_role, 'retention', -amt, trim(p_reason), p_reason_code, auth.uid());

  if suspend then
    if p_role = 'driver' then
      update delivery_drivers set is_suspended = true, is_available = false where profile_id = p_profile;
    else
      update restaurants set is_open = false, is_active = false where owner_id = p_profile and type = 'homecook';
    end if;
  end if;

  insert into notifications (user_id, type, title, body, link)
  values (p_profile, 'system', 'Retenue sur votre caution',
    '−' || amt || ' DH · ' || trim(p_reason) || case when suspend then '. Votre compte est suspendu.' else '' end,
    null);
  return amt;
end;
$$;

create or replace function admin_pay_refund(p_refund uuid)
returns numeric language plpgsql security definer set search_path = public as $$
declare r deposit_refunds%rowtype; bal numeric;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into r from deposit_refunds where id = p_refund for update;
  if not found or r.status <> 'requested' then raise exception 'not_requested'; end if;
  bal := public.deposit_balance(r.profile_id, r.role);
  if bal > 0 then
    insert into deposit_movements (profile_id, role, kind, amount, reason, created_by)
    values (r.profile_id, r.role, 'refund', -bal, 'Remboursement de la caution', auth.uid());
  end if;
  update deposit_refunds set status = 'paid', amount = greatest(bal, 0), processed_at = now(), processed_by = auth.uid()
   where id = p_refund;
  if r.role = 'driver' then
    update delivery_drivers set is_active = false, is_available = false where profile_id = r.profile_id;
  else
    update restaurants set is_open = false, is_active = false where owner_id = r.profile_id and type = 'homecook';
  end if;
  insert into notifications (user_id, type, title, body, link)
  values (r.profile_id, 'system', 'Caution remboursée', greatest(bal, 0) || ' DH vous ont été remboursés.', null);
  return greatest(bal, 0);
end;
$$;

grant execute on function submit_identity(text, text, text, text) to authenticated;
grant execute on function partner_status(text, uuid) to authenticated;
grant execute on function admin_review_identity(uuid, boolean, text) to authenticated;
grant execute on function admin_review_deposit(uuid, boolean, text) to authenticated;
grant execute on function admin_apply_retention(uuid, text, numeric, text, text, boolean) to authenticated;
grant execute on function admin_pay_refund(uuid) to authenticated;
