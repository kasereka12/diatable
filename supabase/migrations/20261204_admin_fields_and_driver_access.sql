-- Security: fields only an admin may change, and what a driver may do on orders.
--
-- 1. delivery_drivers: the "drivers_update" policy lets a driver update their
--    own row, so they could set is_active = true themselves and skip the
--    admin's document review (same for an INSERT with is_active = true, and
--    for is_suspended, the vendor's pause). RLS cannot restrict columns, so a
--    trigger puts the protected columns back.
-- 2. restaurants: same problem: an owner could set is_verified,
--    is_home_featured, rating or reviews, or publish (is_active = true) a
--    restaurant the admin has not verified yet.
-- 3. orders: no policy in the migrations gave drivers access to orders, so
--    the driver space (web and mobile) could neither list its runs nor accept
--    or deliver one. Drivers now read the orders assigned to them or offered
--    to them, claim an offered order that is still unassigned, and mark their
--    own run delivered — and a trigger stops them changing anything else.
--
-- The guards only apply to requests made with the user's own JWT
-- (current_user 'authenticated' or 'anon'). Edge functions (service_role)
-- and SECURITY DEFINER triggers such as cascade_profile_suspension or
-- update_restaurant_rating run as another role and are not affected. The
-- guard functions are therefore NOT security definer: they must see the
-- caller's role.

create or replace function is_api_caller()
returns boolean language sql stable as $$
  select current_user in ('authenticated', 'anon')
$$;


-- ── 1. delivery_drivers ─────────────────────────────────────────────

create or replace function guard_delivery_driver_fields()
returns trigger language plpgsql set search_path = public as $$
declare
  owns_restaurant boolean;
begin
  if not is_api_caller() or is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Self-signup only: a restaurant's own drivers are created by the
    -- create-internal-driver function (service role).
    new.type := 'external';
    new.restaurant_id := null;
    new.is_active := false;
    new.is_suspended := false;
    new.deactivated_by_suspension := false;
    return new;
  end if;

  -- Admin validation gate and suspension bookkeeping.
  new.is_active := old.is_active;
  new.deactivated_by_suspension := old.deactivated_by_suspension;
  new.type := old.type;
  new.restaurant_id := old.restaurant_id;

  -- Only the restaurant that employs the driver pauses them, not the driver.
  if new.is_suspended is distinct from old.is_suspended then
    select exists (
      select 1 from restaurants r where r.id = old.restaurant_id and r.owner_id = auth.uid()
    ) into owns_restaurant;
    if not owns_restaurant then
      new.is_suspended := old.is_suspended;
    end if;
  end if;

  -- A row is only ever claimed by the signed-in user (email claim).
  if new.profile_id is distinct from old.profile_id
     and (old.profile_id is not null or new.profile_id is distinct from auth.uid()) then
    new.profile_id := old.profile_id;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_delivery_driver_fields_trigger on delivery_drivers;
create trigger guard_delivery_driver_fields_trigger
  before insert or update on delivery_drivers
  for each row execute procedure guard_delivery_driver_fields();


-- ── 2. restaurants ──────────────────────────────────────────────────

create or replace function guard_restaurant_fields()
returns trigger language plpgsql set search_path = public as $$
begin
  if not is_api_caller() or is_admin() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.is_verified := false;
    new.is_home_featured := false;
    new.is_active := false;
    new.rating := null;
    new.reviews := 0;
    new.deactivated_by_suspension := false;
    return new;
  end if;

  new.is_verified := old.is_verified;
  new.is_home_featured := old.is_home_featured;
  new.rating := old.rating;
  new.reviews := old.reviews;
  new.deactivated_by_suspension := old.deactivated_by_suspension;
  new.owner_id := old.owner_id;

  -- The owner may pause and resume a verified restaurant, not publish an
  -- unverified one, nor bring back one the suspension cascade took down.
  if new.is_active and not old.is_active
     and (not coalesce(old.is_verified, false) or old.deactivated_by_suspension) then
    new.is_active := false;
  end if;

  return new;
end;
$$;

drop trigger if exists guard_restaurant_fields_trigger on restaurants;
create trigger guard_restaurant_fields_trigger
  before insert or update on restaurants
  for each row execute procedure guard_restaurant_fields();


-- ── 3. orders: driver access ────────────────────────────────────────

-- Driver rows of the signed-in user that the admin has activated.
create or replace function my_active_driver_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select id from delivery_drivers
  where profile_id = auth.uid() and is_active and not is_suspended
$$;

create or replace function has_pending_offer(p_order_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from delivery_offers o
    where o.order_id = p_order_id
      and o.status = 'pending'
      and o.driver_id in (select my_active_driver_ids())
  )
$$;

drop policy if exists "Livreur peut lire ses courses" on orders;
create policy "Livreur peut lire ses courses"
  on orders for select
  using (driver_id in (select my_active_driver_ids()) or has_pending_offer(id));

drop policy if exists "Livreur peut accepter et livrer ses courses" on orders;
create policy "Livreur peut accepter et livrer ses courses"
  on orders for update
  using (
    driver_id in (select my_active_driver_ids())
    or (driver_id is null and has_pending_offer(id))
  )
  with check (driver_id in (select my_active_driver_ids()));

drop policy if exists "Livreur peut lire les articles de ses courses" on order_items;
create policy "Livreur peut lire les articles de ses courses"
  on order_items for select
  using (exists (
    select 1 from orders o
    where o.id = order_id and o.driver_id in (select my_active_driver_ids())
  ));

-- When the one updating is neither the customer, the vendor nor an admin
-- (i.e. a driver through the policy above), only the assignment and the
-- "delivered" status may change. Named "aa_" so it runs before the other
-- BEFORE UPDATE triggers (alphabetical order) and sees the request as sent.
create or replace function guard_driver_order_update()
returns trigger language plpgsql set search_path = public as $$
declare
  allowed text[] := array['driver_id', 'driver_name', 'status'];
begin
  if not is_api_caller() or is_admin() or old.customer_id = auth.uid()
     or exists (select 1 from restaurants r where r.id = old.restaurant_id and r.owner_id = auth.uid()) then
    return new;
  end if;

  if (to_jsonb(new) - allowed) is distinct from (to_jsonb(old) - allowed) then
    raise exception 'driver may only accept or deliver a run' using errcode = '42501';
  end if;
  if new.status is distinct from old.status and new.status <> 'delivered' then
    raise exception 'driver may only mark a run delivered' using errcode = '42501';
  end if;
  if old.driver_id is not null and new.driver_id is distinct from old.driver_id then
    raise exception 'run already assigned' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists aa_guard_driver_order_update on orders;
create trigger aa_guard_driver_order_update
  before update on orders
  for each row execute procedure guard_driver_order_update();
