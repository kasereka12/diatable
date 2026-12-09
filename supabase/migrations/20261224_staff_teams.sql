-- Staff teams in the admin dashboard (owner decision 2026-12-09).
--
-- The current admins (role = 'admin') become super admins: unchanged, they
-- keep every right. New team members get role = 'staff' and a staff_team
-- (marketing, quality, finance, sales), assigned by a super admin from the
-- Users section. Each team only reaches its own sections:
--
--   marketing  overview, showcase, gallery, promo codes, team, reviews, contact messages
--   quality    overview, restaurants (validation), drivers, deposits (identity,
--              deductions), orders (read + status), reviews, contact messages
--   finance    overview, wallets & withdrawals, subscriptions, deposits
--              (payments, refunds), orders (read)
--   sales      overview, restaurants (onboarding), subscriptions (read),
--              showcase, contact messages
--
-- Delivery pricing / commission and user management stay super admin only.
-- Everything here is ADDITIVE: existing is_admin() policies are kept.

-- ── 1. Profile columns ──────────────────────────────────────────────────────
alter table profiles add column if not exists staff_team text
  check (staff_team in ('marketing', 'quality', 'finance', 'sales'));

alter table profiles drop constraint if exists profiles_role_check;
alter table profiles add constraint profiles_role_check
  check (role in ('client', 'vendor', 'admin', 'driver', 'staff'));

-- ── 2. Area check ───────────────────────────────────────────────────────────
-- true for a super admin, or for an active staff member whose team owns the area.
create or replace function has_area(p_area text)
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and p.role = 'staff'
      and coalesce(p.status, 'active') = 'active'
      and p.staff_team = any (case p_area
        when 'overview'       then array['marketing', 'quality', 'finance', 'sales']
        when 'people'         then array['marketing', 'quality', 'finance', 'sales']
        when 'restaurants'    then array['quality', 'sales']
        when 'vitrine'        then array['marketing', 'sales']
        when 'drivers'        then array['quality']
        when 'orders'         then array['quality', 'finance']
        when 'orders_write'   then array['quality']
        when 'reviews'        then array['marketing', 'quality']
        when 'messages'       then array['marketing', 'quality', 'sales']
        when 'subscriptions'  then array['finance', 'sales']
        when 'wallets'        then array['finance']
        when 'gallery'        then array['marketing']
        when 'team'           then array['marketing']
        when 'promos'         then array['marketing']
        when 'trust_identity' then array['quality']
        when 'trust_money'    then array['finance']
        else array[]::text[]
      end)
  )
$$;
revoke all on function has_area(text) from public;
-- anon too: RLS policies call it for every visitor (it returns false for them),
-- without EXECUTE the public restaurant and menu reads fail.
grant execute on function has_area(text) to anon;
grant execute on function has_area(text) to authenticated;

-- ── 3. Only a super admin assigns staff roles and teams ─────────────────────
-- (protect_profile_privileged_fields from 20261223, plus staff_team.)
create or replace function protect_profile_privileged_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.role(), '') not in ('authenticated', 'anon') or is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role then
    if new.role = 'client' and old.role <> 'staff' then
      null;
    elsif new.role = 'vendor' and exists (select 1 from restaurants r where r.owner_id = new.id) then
      null;
    elsif new.role = 'driver' and exists (select 1 from delivery_drivers d where d.profile_id = new.id) then
      null;
    else
      new.role := old.role;
    end if;
  end if;

  new.staff_team := old.staff_team;
  if new.status is distinct from old.status then
    new.status := old.status;
  end if;
  return new;
end;
$$;

-- ── 4. Read/write policies per area (added next to the is_admin() ones) ─────
drop policy if exists "staff_read_profiles" on profiles;
create policy "staff_read_profiles" on profiles for select using (has_area('people'));

drop policy if exists "staff_read_restaurants" on restaurants;
create policy "staff_read_restaurants" on restaurants for select
  using (has_area('restaurants') or has_area('vitrine') or has_area('wallets') or has_area('subscriptions'));
drop policy if exists "staff_update_restaurants" on restaurants;
create policy "staff_update_restaurants" on restaurants for update
  using (has_area('restaurants') or has_area('vitrine'));

drop policy if exists "staff_read_menu" on menu_items;
create policy "staff_read_menu" on menu_items for select using (has_area('restaurants'));

drop policy if exists "staff_read_orders" on orders;
create policy "staff_read_orders" on orders for select using (has_area('orders'));
drop policy if exists "staff_update_orders" on orders;
create policy "staff_update_orders" on orders for update using (has_area('orders_write'));
drop policy if exists "staff_read_order_items" on order_items;
create policy "staff_read_order_items" on order_items for select using (has_area('orders'));

drop policy if exists "staff_delete_reviews" on reviews;
create policy "staff_delete_reviews" on reviews for delete using (has_area('reviews'));

drop policy if exists "staff_read_contact" on contact_messages;
create policy "staff_read_contact" on contact_messages for select using (has_area('messages'));
drop policy if exists "staff_update_contact" on contact_messages;
create policy "staff_update_contact" on contact_messages for update using (has_area('messages'));
drop policy if exists "staff_delete_contact" on contact_messages;
create policy "staff_delete_contact" on contact_messages for delete using (has_area('messages'));

drop policy if exists "staff_read_subscriptions" on subscriptions;
create policy "staff_read_subscriptions" on subscriptions for select using (has_area('subscriptions'));
drop policy if exists "staff_read_subscription_payments" on subscription_payments;
create policy "staff_read_subscription_payments" on subscription_payments for select using (has_area('subscriptions'));

drop policy if exists "staff_read_wallet_tx" on wallet_transactions;
create policy "staff_read_wallet_tx" on wallet_transactions for select using (has_area('wallets'));
drop policy if exists "staff_read_withdrawals" on withdrawals;
create policy "staff_read_withdrawals" on withdrawals for select using (has_area('wallets'));
drop policy if exists "staff_update_withdrawals" on withdrawals;
create policy "staff_update_withdrawals" on withdrawals for update using (has_area('wallets'));

drop policy if exists "staff_manage_dishes" on dishes;
create policy "staff_manage_dishes" on dishes for all using (has_area('gallery')) with check (has_area('gallery'));
drop policy if exists "staff_manage_team" on team;
create policy "staff_manage_team" on team for all using (has_area('team')) with check (has_area('team'));

drop policy if exists "staff_manage_promos" on promo_codes;
create policy "staff_manage_promos" on promo_codes for all using (has_area('promos')) with check (has_area('promos'));
drop policy if exists "staff_read_promo_redemptions" on promo_redemptions;
create policy "staff_read_promo_redemptions" on promo_redemptions for select using (has_area('promos'));

drop policy if exists "staff_read_drivers" on delivery_drivers;
create policy "staff_read_drivers" on delivery_drivers for select using (has_area('drivers'));
drop policy if exists "staff_update_drivers" on delivery_drivers;
create policy "staff_update_drivers" on delivery_drivers for update using (has_area('drivers'));

drop policy if exists "staff_read_identity" on identity_documents;
create policy "staff_read_identity" on identity_documents for select using (has_area('trust_identity'));
drop policy if exists "staff_read_partner_deposits" on partner_deposits;
create policy "staff_read_partner_deposits" on partner_deposits for select using (has_area('trust_identity') or has_area('trust_money'));
drop policy if exists "staff_manage_deposit_accounts" on deposit_accounts;
create policy "staff_manage_deposit_accounts" on deposit_accounts for all using (has_area('trust_money')) with check (has_area('trust_money'));
drop policy if exists "staff_read_deposit_movements" on deposit_movements;
create policy "staff_read_deposit_movements" on deposit_movements for select using (has_area('trust_identity') or has_area('trust_money'));
drop policy if exists "staff_read_deposit_refunds" on deposit_refunds;
create policy "staff_read_deposit_refunds" on deposit_refunds for select using (has_area('trust_money'));
drop policy if exists "staff_read_terms" on terms_acceptances;
create policy "staff_read_terms" on terms_acceptances for select using (has_area('trust_identity') or has_area('trust_money'));

-- Driver documents (private bucket): quality reads them.
drop policy if exists "staff_read_driver_documents" on storage.objects;
create policy "staff_read_driver_documents" on storage.objects for select
  using (bucket_id = 'driver-documents' and (has_area('drivers') or has_area('trust_identity')));

-- ── 5. Guards and admin RPCs: accept the right team ─────────────────────────
-- Patched from their live definitions, so only the admin check changes.
do $$
declare
  fn  text;
  def text;
  patched text;
  rules text[][] := array[
    -- function signature, text to find, replacement
    array['public.admin_review_identity(uuid,boolean,text)', 'if not is_admin() then', 'if not has_area(''trust_identity'') then'],
    array['public.admin_apply_retention(uuid,text,numeric,text,text,boolean)', 'if not is_admin() then', 'if not has_area(''trust_identity'') then'],
    array['public.admin_review_deposit(uuid,boolean,text)', 'if not is_admin() then', 'if not has_area(''trust_money'') then'],
    array['public.admin_pay_refund(uuid)', 'if not is_admin() then', 'if not has_area(''trust_money'') then'],
    array['public.partner_status(text,uuid)', 'and not is_admin()', 'and not (has_area(''trust_identity'') or has_area(''trust_money''))'],
    array['public.guard_delivery_driver_fields()', 'or is_admin() then', 'or is_admin() or has_area(''drivers'') then'],
    array['public.guard_restaurant_fields()', 'or is_admin() then', 'or is_admin() or has_area(''restaurants'') or has_area(''vitrine'') then'],
    array['public.guard_driver_order_update()', 'is_admin() or old.customer_id', 'is_admin() or has_area(''orders_write'') or old.customer_id']
  ];
  i int;
begin
  for i in 1 .. array_length(rules, 1) loop
    fn := rules[i][1];
    if to_regprocedure(fn) is null then
      raise notice 'skip %, not found', fn;
      continue;
    end if;
    def := pg_get_functiondef(to_regprocedure(fn));
    patched := replace(def, rules[i][2], rules[i][3]);
    if patched = def then
      if position(rules[i][3] in def) > 0 then continue; end if; -- already patched
      raise exception 'could not patch % (text not found: %)', fn, rules[i][2];
    end if;
    execute patched;
  end loop;
end $$;

-- A showcase-only staff member (marketing) may change is_home_featured and
-- nothing else on a restaurant. Runs before guard_restaurant_fields_trigger.
create or replace function guard_showcase_staff()
returns trigger language plpgsql set search_path = public as $$
begin
  if not is_api_caller() or is_admin() or has_area('restaurants') or old.owner_id = auth.uid() then
    return new;
  end if;
  if has_area('vitrine')
     and (to_jsonb(new) - 'is_home_featured' - 'updated_at') is distinct from (to_jsonb(old) - 'is_home_featured' - 'updated_at') then
    raise exception 'showcase staff may only change the showcase' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists aa_guard_showcase_staff on restaurants;
create trigger aa_guard_showcase_staff
  before update on restaurants
  for each row execute procedure guard_showcase_staff();
