-- Security hardening (audit of 2026-12-09).
--
-- 1. CRITICAL: a vendor could rewrite any column of their restaurant's orders
--    (the policy "Vendeur peut modifier les commandes de son restaurant" has
--    no column restriction and guard_driver_order_update lets the owner
--    through). Setting payment_method = 'card', payment_status = 'paid' and a
--    large vendor_subtotal credited the wallet, then a withdrawal could be
--    requested. A vendor could also close a delivery without the customer's
--    code. Now a vendor may only change status / driver_id / driver_name, and
--    a customer may only cancel.
-- 2. HIGH: "Système peut créer des notifications" (with check true) let any
--    account insert a notification, hence a real push, for any user.
--    Notifications are only created by security-definer functions and Edge
--    Functions (service role), which bypass RLS: the policy is removed.
-- 3. Reviews: only a customer with a delivered order from the restaurant.
-- 4. Messages: a participant may only mark the other's messages as read.
-- 5. Profile role: a user may switch to 'vendor' only once they own a
--    restaurant, to 'driver' only once they have a driver row; signup no
--    longer accepts 'driver' (the driver flows set it after creating the row).

-- ── 1. Orders: what the vendor and the customer may change ──────────────────
create or replace function guard_party_order_update()
returns trigger language plpgsql set search_path = public as $$
declare
  is_owner boolean;
begin
  if not is_api_caller() or is_admin() then
    return new;
  end if;

  select exists (
    select 1 from restaurants r where r.id = old.restaurant_id and r.owner_id = auth.uid()
  ) into is_owner;

  if is_owner then
    if (to_jsonb(new) - array['status', 'driver_id', 'driver_name', 'updated_at'])
       is distinct from (to_jsonb(old) - array['status', 'driver_id', 'driver_name', 'updated_at']) then
      raise exception 'vendor may only change the status or the driver' using errcode = '42501';
    end if;
    if new.status is distinct from old.status then
      if old.status in ('delivered', 'cancelled') then
        raise exception 'order already closed' using errcode = '42501';
      end if;
      -- A run carried by a driver is closed by confirm_delivery (customer code).
      if new.status = 'delivered' and old.delivery_mode = 'delivery' and old.driver_id is not null then
        raise exception 'use confirm_delivery with the customer code' using errcode = '42501';
      end if;
    end if;
    return new;
  end if;

  if old.customer_id = auth.uid() then
    if (to_jsonb(new) - array['status', 'updated_at']) is distinct from (to_jsonb(old) - array['status', 'updated_at'])
       or new.status is distinct from 'cancelled' then
      raise exception 'customer may only cancel the order' using errcode = '42501';
    end if;
    return new;
  end if;

  -- Drivers are handled by aa_guard_driver_order_update.
  return new;
end;
$$;

drop trigger if exists ab_guard_party_order_update on orders;
create trigger ab_guard_party_order_update
  before update on orders
  for each row execute procedure guard_party_order_update();

-- ── 2. Notifications: no direct inserts from the API ────────────────────────
drop policy if exists "Système peut créer des notifications" on notifications;

-- ── 3. Reviews: only after a delivered order ────────────────────────────────
drop policy if exists "Utilisateur connecté peut écrire un avis" on reviews;
create policy "Utilisateur connecté peut écrire un avis"
  on reviews for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from orders o
      where o.customer_id = auth.uid()
        and o.restaurant_id = reviews.restaurant_id
        and o.status = 'delivered'
    )
  );

create or replace function guard_review_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if not is_api_caller() or is_admin() then
    return new;
  end if;
  new.user_id := old.user_id;
  new.restaurant_id := old.restaurant_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists guard_review_update on reviews;
create trigger guard_review_update
  before update on reviews
  for each row execute procedure guard_review_update();

-- ── 4. Messages: only the read flag, only by the recipient ──────────────────
create or replace function guard_message_update()
returns trigger language plpgsql set search_path = public as $$
begin
  if not is_api_caller() or is_admin() then
    return new;
  end if;
  if (to_jsonb(new) - 'is_read') is distinct from (to_jsonb(old) - 'is_read') then
    raise exception 'messages cannot be edited' using errcode = '42501';
  end if;
  if new.is_read is distinct from old.is_read and old.sender_id = auth.uid() then
    raise exception 'only the recipient marks a message as read' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists guard_message_update on messages;
create trigger guard_message_update
  before update on messages
  for each row execute procedure guard_message_update();

-- ── 5. Profile role ─────────────────────────────────────────────────────────
create or replace function protect_profile_privileged_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- Service role (Edge Functions) and SQL run by the owner are trusted.
  -- auth.role() comes from the request JWT; is_api_caller() cannot be used
  -- here because current_user is the owner inside a security definer function.
  if coalesce(auth.role(), '') not in ('authenticated', 'anon') or is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role then
    if new.role = 'client' then
      null; -- stepping back to client is always allowed
    elsif new.role = 'vendor' and exists (select 1 from restaurants r where r.owner_id = new.id) then
      null; -- vendor onboarding: the restaurant row is created first
    elsif new.role = 'driver' and exists (select 1 from delivery_drivers d where d.profile_id = new.id) then
      null; -- driver onboarding: the driver row is created first
    else
      new.role := old.role;
    end if;
  end if;

  if new.status is distinct from old.status then
    new.status := old.status;
  end if;
  return new;
end;
$$;

create or replace function handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  requested text := new.raw_user_meta_data->>'role';
begin
  insert into public.profiles (id, full_name, role, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    -- 'vendor' is kept for the web Register page (the dashboard then asks for
    -- the restaurant, which stays hidden until an admin verifies it);
    -- 'driver' is set later, once the driver row exists.
    case when requested = 'vendor' then 'vendor' else 'client' end,
    new.email
  );
  return new;
end;
$$;
