-- Delivery code (proof of hand-over) and the driver's cash view.
--
-- 1. Every delivery order gets a 4-digit code that only its customer can
--    read. The assigned driver marks the run delivered through
--    confirm_delivery(order, code) and no longer by a plain update. After 5
--    wrong codes the run is locked and the admins are told; an admin (or the
--    vendor) can still close it.
-- 2. orders.delivered_at records when a run was delivered, for the driver's
--    cash screen (money collected, owed to restaurants, earned).

-- ── 1. Codes ─────────────────────────────────────────────────────────

create table if not exists order_delivery_codes (
  order_id   uuid primary key references orders(id) on delete cascade,
  code       text not null check (code ~ '^[0-9]{4}$'),
  attempts   integer not null default 0,
  locked     boolean not null default false,
  created_at timestamptz not null default now()
);

alter table order_delivery_codes enable row level security;

-- Only the customer reads the code; the driver never can (no policy).
drop policy if exists "Client lit le code de sa commande" on order_delivery_codes;
create policy "Client lit le code de sa commande"
  on order_delivery_codes for select
  using (exists (select 1 from orders o where o.id = order_id and o.customer_id = auth.uid()));

drop policy if exists "Admin lit les codes" on order_delivery_codes;
create policy "Admin lit les codes"
  on order_delivery_codes for select using (is_admin());

create or replace function create_delivery_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.delivery_mode = 'delivery' then
    insert into order_delivery_codes (order_id, code)
    values (new.id, lpad((floor(random() * 10000))::int::text, 4, '0'))
    on conflict (order_id) do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists create_delivery_code on orders;
create trigger create_delivery_code
  after insert on orders
  for each row execute procedure create_delivery_code();

-- ── 2. delivered_at ──────────────────────────────────────────────────

alter table orders add column if not exists delivered_at timestamptz;

create or replace function set_delivered_at()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'delivered' and old.status is distinct from 'delivered' then
    new.delivered_at := coalesce(new.delivered_at, now());
  end if;
  return new;
end;
$$;

-- "s…" runs after "aa_guard_driver_order_update", which sees the request as sent.
drop trigger if exists set_delivered_at on orders;
create trigger set_delivered_at
  before update on orders
  for each row execute procedure set_delivered_at();

create index if not exists idx_orders_driver_delivered
  on orders (driver_id, delivered_at desc) where status = 'delivered';

-- ── 3. Drivers deliver only through the code ─────────────────────────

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
  if new.status is distinct from old.status then
    -- "delivered" now goes through confirm_delivery(), which checks the code.
    raise exception 'use confirm_delivery with the customer code' using errcode = '42501';
  end if;
  if old.driver_id is not null and new.driver_id is distinct from old.driver_id then
    raise exception 'run already assigned' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- Returns 'ok', 'wrong' (with attempts left in the message) or 'locked'.
create or replace function confirm_delivery(p_order_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_code  order_delivery_codes%rowtype;
  v_max   constant integer := 5;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found or v_order.driver_id is null
     or v_order.driver_id not in (select my_active_driver_ids()) then
    raise exception 'not your run' using errcode = '42501';
  end if;
  if v_order.status = 'delivered' then
    return jsonb_build_object('result', 'ok');
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'order cancelled' using errcode = '22023';
  end if;

  select * into v_code from order_delivery_codes where order_id = p_order_id for update;

  -- Orders placed before codes existed are closed as before.
  if found then
    if v_code.locked then
      return jsonb_build_object('result', 'locked');
    end if;
    if coalesce(trim(p_code), '') <> v_code.code then
      update order_delivery_codes
        set attempts = attempts + 1, locked = attempts + 1 >= v_max
        where order_id = p_order_id;
      if v_code.attempts + 1 >= v_max then
        insert into notifications (user_id, type, title, body, link)
        select p.id, 'order', 'Remise bloquée',
               'Code de remise faux 5 fois sur la commande #' || upper(left(p_order_id::text, 8)) || '. À vérifier avec le livreur et le client.',
               '/admin'
        from profiles p where p.role = 'admin';
        return jsonb_build_object('result', 'locked');
      end if;
      return jsonb_build_object('result', 'wrong', 'attempts_left', v_max - v_code.attempts - 1);
    end if;
  end if;

  update orders set status = 'delivered' where id = p_order_id;
  return jsonb_build_object('result', 'ok');
end;
$$;

revoke all on function confirm_delivery(uuid, text) from public, anon;
grant execute on function confirm_delivery(uuid, text) to authenticated;
