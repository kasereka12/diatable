-- Order timing (owner request 2026-12-15).
--
-- 1. orders.confirmed_at / orders.ready_at: when the table accepted the order
--    and when it was ready. With picked_up_at (20261219) and delivered_at
--    (20261211) every step now has its time. Written by the trigger below
--    only: a value sent by an app is ignored.
-- 2. admin_prep_punctuality(): per table, the preparation time promised to
--    the customer against the real one, and how many orders were late.
-- 3. admin_driver_delivery_times(): per driver, the time from pick-up to
--    delivery, and the wait between "ready" and pick-up.
-- Both for the super admin and the quality team (area 'incidents').
--
-- The apps also move the customer's arrival time when a step runs late
-- (packages/core/src/utils/liveEta.ts); nothing to store for that.

alter table orders add column if not exists confirmed_at timestamptz;
alter table orders add column if not exists ready_at timestamptz;

create or replace function stamp_order_steps()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.confirmed_at := null;
    new.ready_at := null;
  else
    new.confirmed_at := old.confirmed_at;
    new.ready_at := old.ready_at;
  end if;

  -- Accepted: the order left "pending" (straight to a later step included).
  if new.confirmed_at is null and new.status in ('confirmed', 'preparing', 'ready', 'delivered') then
    new.confirmed_at := now();
  end if;

  -- Ready: marked ready, or picked up / delivered without the "ready" step
  -- (then the pick-up time is the best we know).
  if new.ready_at is null then
    if new.status = 'ready' then
      new.ready_at := now();
    elsif new.picked_up_at is not null then
      new.ready_at := new.picked_up_at;
    elsif new.status = 'delivered' then
      new.ready_at := now();
    end if;
  end if;

  return new;
end;
$$;

-- "zy_": after the guards (aa_, ab_, ac_…), before zz_ triggers.
drop trigger if exists zy_stamp_order_steps on orders;
create trigger zy_stamp_order_steps
  before insert or update on orders
  for each row execute procedure stamp_order_steps();

create index if not exists idx_orders_ready_at on orders (ready_at) where ready_at is not null;
create index if not exists idx_orders_delivered_at on orders (delivered_at) where delivered_at is not null;

-- ── Tables: promised vs real preparation time ──────────────────────────────
-- An order is late when the real preparation exceeds the promise by more
-- than 5 minutes. Orders for later are left out (the kitchen starts when it
-- chooses), and so are orders from before this migration (no ready_at).
create or replace function admin_prep_punctuality(p_from timestamptz, p_to timestamptz)
returns table (
  restaurant_id uuid, name text, type text,
  orders bigint, promised_min numeric, actual_min numeric,
  late_orders bigint, late_pct numeric, worst_late_min numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('incidents') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with t as (
    select o.restaurant_id as rid,
           o.estimated_prep_min::numeric as promised,
           extract(epoch from (o.ready_at - coalesce(o.confirmed_at, o.created_at))) / 60.0 as actual
    from orders o
    where o.ready_at is not null
      and o.estimated_prep_min is not null
      and o.scheduled_for is null
      and o.status <> 'cancelled'
      and o.created_at >= p_from and o.created_at < p_to
  )
  select r.id, r.name, r.type,
         count(*),
         round(avg(t.promised), 1),
         round(avg(t.actual)::numeric, 1),
         count(*) filter (where t.actual > t.promised + 5),
         round(100.0 * count(*) filter (where t.actual > t.promised + 5) / count(*), 0),
         round(greatest(max(t.actual - t.promised), 0)::numeric, 0)
  from t join restaurants r on r.id = t.rid
  group by r.id, r.name, r.type
  order by 8 desc, 7 desc, r.name;
end;
$$;

-- ── Drivers: pick-up → delivery ─────────────────────────────────────────────
create or replace function admin_driver_delivery_times(p_from timestamptz, p_to timestamptz)
returns table (
  driver_id uuid, full_name text, type text,
  runs bigint, avg_ride_min numeric, slowest_ride_min numeric, avg_wait_min numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('incidents') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select d.id, d.full_name, d.type,
         count(*),
         round(avg(extract(epoch from (o.delivered_at - o.picked_up_at)) / 60.0)::numeric, 1),
         round(max(extract(epoch from (o.delivered_at - o.picked_up_at)) / 60.0)::numeric, 0),
         -- Time the order waited at the table once ready (driver late to pick up).
         round(avg(greatest(extract(epoch from (o.picked_up_at - o.ready_at)), 0) / 60.0)
                 filter (where o.ready_at is not null and o.ready_at <> o.picked_up_at)::numeric, 1)
  from orders o join delivery_drivers d on d.id = o.driver_id
  where o.status = 'delivered'
    and o.picked_up_at is not null
    and o.delivered_at is not null
    and o.delivered_at >= p_from and o.delivered_at < p_to
  group by d.id, d.full_name, d.type
  order by 5 desc nulls last, d.full_name;
end;
$$;

revoke all on function admin_prep_punctuality(timestamptz, timestamptz) from public, anon;
revoke all on function admin_driver_delivery_times(timestamptz, timestamptz) from public, anon;
grant execute on function admin_prep_punctuality(timestamptz, timestamptz) to authenticated;
grant execute on function admin_driver_delivery_times(timestamptz, timestamptz) to authenticated;
