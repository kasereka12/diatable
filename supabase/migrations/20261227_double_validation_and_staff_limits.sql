-- Staff limits and two-team restaurant validation.
--
-- 1. Orders: no staff team changes an order status any more (quality and
--    finance read orders only). Only the super admin keeps that right.
-- 2. Drivers: the quality team keeps reading drivers and validating them
--    (is_active), but no staff member changes a driver's availability: that
--    is the driver's own state.
-- 3. Restaurants: a restaurant is verified only once BOTH the quality team
--    and the sales team approved it. is_verified is now derived from the two
--    approvals, for every caller: nobody, the super admin included, can set
--    it directly. Teams approve or refuse through review_restaurant(); the
--    super admin can only withdraw a validation (both teams must then
--    approve again), never grant one.
--
-- Apply after 20261226.

-- ── 1. Orders: drop the staff write area ────────────────────────────────────
create or replace function has_area(p_area text)
returns boolean language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from profiles p
    where p.id = auth.uid()
      and p.role = 'staff'
      and coalesce(p.status, 'active') = 'active'
      and p.staff_team = any (case p_area
        when 'overview'        then array['marketing', 'quality', 'finance', 'sales']
        when 'people'          then array['marketing', 'quality', 'finance', 'sales']
        when 'restaurants'     then array['quality', 'sales']
        when 'vitrine'         then array['marketing', 'sales']
        when 'drivers'         then array['quality']
        when 'orders'          then array['quality', 'finance']
        when 'reviews'         then array['marketing', 'quality']
        when 'messages'        then array['marketing', 'quality', 'sales']
        when 'subscriptions'   then array['finance', 'sales']
        when 'wallets'         then array['finance']
        when 'gallery'         then array['marketing']
        when 'promos'          then array['marketing']
        when 'trust_identity'  then array['quality']
        when 'trust_money'     then array['finance']
        when 'incidents'       then array['quality']
        when 'finance_reports' then array['finance']
        when 'pipeline'        then array['sales']
        when 'growth'          then array['marketing']
        else array[]::text[]   -- 'orders_write', 'audit' and anything unknown: super admin only
      end)
  )
$$;

-- ── 2. Drivers: staff never change availability ─────────────────────────────
create or replace function guard_driver_staff()
returns trigger language plpgsql set search_path = public as $$
begin
  if is_api_caller() and not is_admin() and exists (
    select 1 from profiles p where p.id = auth.uid() and p.role = 'staff'
  ) then
    new.is_available := old.is_available;
  end if;
  return new;
end;
$$;

drop trigger if exists aa_guard_driver_staff on delivery_drivers;
create trigger aa_guard_driver_staff
  before update on delivery_drivers
  for each row execute procedure guard_driver_staff();

-- ── 3. Restaurants: two-team validation ─────────────────────────────────────
alter table restaurants
  add column if not exists quality_approved_at timestamptz,
  add column if not exists quality_reviewed_by uuid references profiles(id) on delete set null,
  add column if not exists quality_note text,
  add column if not exists sales_approved_at timestamptz,
  add column if not exists sales_reviewed_by uuid references profiles(id) on delete set null,
  add column if not exists sales_note text;

-- Restaurants already verified stay verified.
update restaurants
   set quality_approved_at = coalesce(quality_approved_at, now()),
       sales_approved_at   = coalesce(sales_approved_at, now())
 where is_verified;

-- Runs last among the BEFORE triggers (name order), after the other guards.
create or replace function derive_restaurant_verified()
returns trigger language plpgsql set search_path = public as $$
begin
  -- The approval columns only change through review_restaurant() (security
  -- definer, so is_api_caller() is false inside it).
  if is_api_caller() then
    if tg_op = 'INSERT' then
      new.quality_approved_at := null; new.quality_reviewed_by := null; new.quality_note := null;
      new.sales_approved_at   := null; new.sales_reviewed_by   := null; new.sales_note   := null;
    else
      new.quality_approved_at := old.quality_approved_at;
      new.quality_reviewed_by := old.quality_reviewed_by;
      new.quality_note        := old.quality_note;
      new.sales_approved_at   := old.sales_approved_at;
      new.sales_reviewed_by   := old.sales_reviewed_by;
      new.sales_note          := old.sales_note;
    end if;
  end if;

  new.is_verified := new.quality_approved_at is not null and new.sales_approved_at is not null;
  -- An unverified restaurant is never online.
  if not new.is_verified then
    new.is_active := false;
  end if;
  return new;
end;
$$;

drop trigger if exists zz_derive_restaurant_verified on restaurants;
create trigger zz_derive_restaurant_verified
  before insert or update on restaurants
  for each row execute procedure derive_restaurant_verified();

-- p_decision: 'approve' | 'refuse' (quality or sales member, for their own
-- team) or 'withdraw' (super admin: clears both approvals).
create or replace function review_restaurant(p_restaurant uuid, p_decision text, p_note text default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me profiles%rowtype;
  r  restaurants%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'forbidden' using errcode = '42501'; end if;

  select * into r from restaurants where id = p_restaurant for update;
  if r.id is null then raise exception 'restaurant not found' using errcode = 'P0002'; end if;

  if p_decision = 'withdraw' then
    if me.role <> 'admin' then raise exception 'forbidden' using errcode = '42501'; end if;
    update restaurants
       set quality_approved_at = null, sales_approved_at = null
     where id = r.id;

  elsif p_decision in ('approve', 'refuse') then
    -- Only the two teams decide; the super admin cannot validate for them.
    if me.role <> 'staff' or coalesce(me.status, 'active') <> 'active'
       or me.staff_team not in ('quality', 'sales') then
      raise exception 'only the quality and sales teams validate a restaurant' using errcode = '42501';
    end if;
    if p_decision = 'refuse' and v_note is null then
      raise exception 'a reason is required to refuse' using errcode = '22023';
    end if;

    if me.staff_team = 'quality' then
      update restaurants
         set quality_approved_at = case when p_decision = 'approve' then now() end,
             quality_reviewed_by = me.id,
             quality_note        = v_note
       where id = r.id;
    else
      update restaurants
         set sales_approved_at = case when p_decision = 'approve' then now() end,
             sales_reviewed_by = me.id,
             sales_note        = v_note
       where id = r.id;
    end if;

    -- First time both teams agree: publish it.
    update restaurants set is_active = true
     where id = r.id and is_verified and not coalesce(r.is_verified, false);
  else
    raise exception 'unknown decision %', p_decision using errcode = '22023';
  end if;

  select * into r from restaurants where id = p_restaurant;
  return jsonb_build_object(
    'is_verified', r.is_verified, 'is_active', r.is_active,
    'quality_approved_at', r.quality_approved_at, 'quality_note', r.quality_note,
    'sales_approved_at', r.sales_approved_at, 'sales_note', r.sales_note
  );
end;
$$;

revoke all on function review_restaurant(uuid, text, text) from public, anon;
grant execute on function review_restaurant(uuid, text, text) to authenticated;
