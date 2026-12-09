-- Admin insights for the staff teams (owner request 2026-12-09, "fait tout").
-- Apply after 20261224_staff_teams.sql.
--
-- 1. Alerts (handover blocked after 5 wrong codes, run deferred by the driver)
--    also reach the quality team, not only super admins.
-- 2. New areas: incidents (quality), finance_reports (finance),
--    pipeline (sales), growth (marketing), audit (super admin only).
--    The "team" page (About page members) becomes super admin only.
-- 3. Read-only RPCs for those sections (security definer, checked by area).
-- 4. Audit log of what super admins and staff change.

-- ── 1. Area map (same as 20261224, plus the new areas) ──────────────────────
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
        when 'orders_write'    then array['quality']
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
        else array[]::text[]   -- 'audit' and anything unknown: super admin only
      end)
  )
$$;

-- ── 2. Alerts go to super admins and the quality team ───────────────────────
do $$
declare
  fn text; def text; patched text;
  fns text[] := array['public.confirm_delivery(uuid,text)', 'public.report_handover_problem(uuid,text)'];
begin
  foreach fn in array fns loop
    if to_regprocedure(fn) is null then raise notice 'skip %', fn; continue; end if;
    def := pg_get_functiondef(to_regprocedure(fn));
    if position('p.staff_team = ''quality''' in def) > 0 then continue; end if; -- already done
    patched := replace(def, 'where p.role = ''admin''',
      'where p.role = ''admin'' or (p.role = ''staff'' and p.staff_team = ''quality'' and coalesce(p.status, ''active'') = ''active'')');
    if patched = def then raise exception 'could not patch % (admin recipients not found)', fn; end if;
    execute patched;
  end loop;
end $$;

-- Driver ratings readable by quality.
drop policy if exists "staff_read_driver_reviews" on driver_reviews;
create policy "staff_read_driver_reviews" on driver_reviews for select using (has_area('incidents') or has_area('drivers'));

-- ── 3. RPCs ─────────────────────────────────────────────────────────────────
-- Incidents: handovers blocked (5 wrong codes) and runs deferred by the driver.
create or replace function admin_incidents()
returns table (
  order_id uuid, happened_at timestamptz, kind text, reason text, status text,
  attempts int, restaurant_name text, driver_name text, customer_name text, customer_phone text
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('incidents') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select o.id,
         coalesce(o.handover_deferred_at, o.updated_at, o.created_at),
         case when c.locked then 'locked' else 'deferred' end,
         o.handover_defer_reason,
         o.status,
         coalesce(c.attempts, 0),
         r.name, d.full_name, p.full_name, o.delivery_phone
  from orders o
  left join order_delivery_codes c on c.order_id = o.id
  left join restaurants r on r.id = o.restaurant_id
  left join delivery_drivers d on d.id = o.driver_id
  left join profiles p on p.id = o.customer_id
  where coalesce(c.locked, false) or o.handover_deferred_at is not null
  order by 2 desc
  limit 300;
end;
$$;

-- Cash held by drivers over a period (delivered runs): collected from
-- customers, kept as run fee, owed to the restaurants (same rule as the app).
create or replace function admin_driver_cash(p_from timestamptz, p_to timestamptz)
returns table (
  driver_id uuid, driver_name text, driver_phone text, driver_type text,
  runs bigint, cash_runs bigint, collected numeric, earned numeric, owed numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('finance_reports') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select d.id, d.full_name, d.phone, d.type,
         count(*),
         count(*) filter (where o.payment_method = 'cash_on_delivery'),
         coalesce(sum(o.total) filter (where o.payment_method = 'cash_on_delivery'), 0),
         coalesce(sum(coalesce(o.driver_fee, o.delivery_fee, 0)), 0),
         coalesce(sum(greatest(0, o.total - coalesce(o.driver_fee, o.delivery_fee, 0))) filter (where o.payment_method = 'cash_on_delivery'), 0)
  from orders o
  join delivery_drivers d on d.id = o.driver_id
  where o.status = 'delivered'
    and coalesce(o.delivered_at, o.updated_at, o.created_at) >= p_from
    and coalesce(o.delivered_at, o.updated_at, o.created_at) < p_to
  group by d.id, d.full_name, d.phone, d.type
  order by 9 desc;
end;
$$;

-- Platform figures over a period (delivered orders).
create or replace function admin_revenue(p_from timestamptz, p_to timestamptz)
returns table (
  orders bigint, card_orders bigint, cash_orders bigint, gross numeric,
  dishes_customer numeric, dishes_vendor numeric, markup numeric,
  delivery_fees numeric, driver_fees numeric, service_fees numeric,
  discounts numeric, card_commission numeric
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('finance_reports') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with o as (
    select * from orders
    where status = 'delivered'
      and coalesce(delivered_at, updated_at, created_at) >= p_from
      and coalesce(delivered_at, updated_at, created_at) < p_to
  )
  select count(*),
         count(*) filter (where o.payment_method = 'card'),
         count(*) filter (where o.payment_method = 'cash_on_delivery'),
         coalesce(sum(o.total), 0),
         coalesce(sum(o.subtotal), 0),
         coalesce(sum(coalesce(o.vendor_subtotal, o.subtotal)), 0),
         coalesce(sum(o.subtotal - coalesce(o.vendor_subtotal, o.subtotal)), 0),
         coalesce(sum(o.delivery_fee), 0),
         coalesce(sum(coalesce(o.driver_fee, o.delivery_fee, 0)), 0),
         coalesce(sum(o.service_fee), 0),
         coalesce(sum(o.discount), 0),
         (select coalesce(sum(w.commission_amount), 0) from wallet_transactions w
           where w.created_at >= p_from and w.created_at < p_to)
  from o;
end;
$$;

-- Restaurants for sales: where each one stands and how it performs.
create or replace function admin_restaurant_performance(p_from timestamptz, p_to timestamptz)
returns table (
  restaurant_id uuid, name text, type text, location text, phone text, owner_email text,
  is_active boolean, is_verified boolean, created_at timestamptz,
  dishes bigint, orders bigint, revenue numeric, views bigint, rating numeric, plan text
) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('pipeline') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select r.id, r.name, r.type, r.location, r.phone, pr.email,
         coalesce(r.is_active, false), coalesce(r.is_verified, false), r.created_at,
         (select count(*) from menu_items m where m.restaurant_id = r.id),
         (select count(*) from orders o where o.restaurant_id = r.id and o.status = 'delivered'
            and coalesce(o.delivered_at, o.created_at) >= p_from and coalesce(o.delivered_at, o.created_at) < p_to),
         (select coalesce(sum(coalesce(o.vendor_subtotal, o.subtotal)), 0) from orders o where o.restaurant_id = r.id and o.status = 'delivered'
            and coalesce(o.delivered_at, o.created_at) >= p_from and coalesce(o.delivered_at, o.created_at) < p_to),
         (select count(*) from restaurant_views v where v.restaurant_id = r.id and v.created_at >= p_from and v.created_at < p_to),
         (select round(avg(rv.rating)::numeric, 1) from reviews rv where rv.restaurant_id = r.id),
         coalesce((select s.plan from subscriptions s where s.vendor_id = r.owner_id and s.status = 'active' limit 1), 'free')
  from restaurants r
  left join profiles pr on pr.id = r.owner_id
  order by r.created_at desc;
end;
$$;

-- Promo codes for marketing: how much each one was used and what it cost.
create or replace function admin_promo_stats()
returns table (code text, kind text, value numeric, is_active boolean, uses bigint, customers bigint, discount_total numeric, orders_total numeric)
language plpgsql stable security definer set search_path = public as $$
begin
  if not (has_area('growth') or has_area('promos')) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  select c.code, c.kind, c.value, c.is_active,
         count(pr.order_id), count(distinct pr.user_id),
         coalesce(sum(pr.discount), 0), coalesce(sum(o.total), 0)
  from promo_codes c
  left join promo_redemptions pr on pr.code = c.code
  left join orders o on o.id = pr.order_id and o.status <> 'cancelled'
  group by c.code, c.kind, c.value, c.is_active
  order by 5 desc, c.code;
end;
$$;

-- Sign-ups per week and role, for marketing.
create or replace function admin_signups(p_weeks int default 12)
returns table (week_start date, clients bigint, vendors bigint, drivers bigint)
language plpgsql stable security definer set search_path = public as $$
begin
  if not has_area('growth') then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
  with weeks as (
    select generate_series(date_trunc('week', now()) - make_interval(weeks => greatest(p_weeks, 1) - 1), date_trunc('week', now()), interval '1 week')::date as w
  )
  select weeks.w,
         count(p.id) filter (where p.role = 'client'),
         count(p.id) filter (where p.role = 'vendor'),
         count(p.id) filter (where p.role = 'driver')
  from weeks
  left join profiles p on date_trunc('week', p.created_at)::date = weeks.w
  group by weeks.w
  order by weeks.w;
end;
$$;

revoke all on function admin_incidents() from public, anon;
revoke all on function admin_driver_cash(timestamptz, timestamptz) from public, anon;
revoke all on function admin_revenue(timestamptz, timestamptz) from public, anon;
revoke all on function admin_restaurant_performance(timestamptz, timestamptz) from public, anon;
revoke all on function admin_promo_stats() from public, anon;
revoke all on function admin_signups(int) from public, anon;
grant execute on function admin_incidents() to authenticated;
grant execute on function admin_driver_cash(timestamptz, timestamptz) to authenticated;
grant execute on function admin_revenue(timestamptz, timestamptz) to authenticated;
grant execute on function admin_restaurant_performance(timestamptz, timestamptz) to authenticated;
grant execute on function admin_promo_stats() to authenticated;
grant execute on function admin_signups(int) to authenticated;

-- ── 4. Audit log ────────────────────────────────────────────────────────────
create table if not exists admin_audit (
  id          bigint generated always as identity primary key,
  actor_id    uuid references profiles(id) on delete set null,
  actor_name  text,
  actor_role  text,
  actor_team  text,
  action      text not null,          -- insert / update / delete
  entity      text not null,          -- table name
  entity_id   text,
  changes     jsonb,                  -- {column: {from, to}} for updates, the row for insert/delete
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on admin_audit (created_at desc);
create index if not exists admin_audit_actor_idx on admin_audit (actor_id, created_at desc);

alter table admin_audit enable row level security;
drop policy if exists "audit_super_admin_read" on admin_audit;
create policy "audit_super_admin_read" on admin_audit for select using (is_admin());
-- no insert/update/delete policy: only the trigger below writes, nobody edits.

create or replace function log_admin_action()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  me profiles%rowtype;
  diff jsonb := '{}'::jsonb;
  k text;
  row_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  row_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  rid text;
begin
  if auth.uid() is null then return null; end if;
  select * into me from profiles where id = auth.uid();
  if not found or me.role not in ('admin', 'staff') then return null; end if;

  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(row_new) loop
      if k in ('updated_at') then continue; end if;
      if (row_new -> k) is distinct from (row_old -> k) then
        diff := diff || jsonb_build_object(k, jsonb_build_object('from', row_old -> k, 'to', row_new -> k));
      end if;
    end loop;
    if diff = '{}'::jsonb then return null; end if;
  else
    diff := coalesce(row_new, row_old);
  end if;

  rid := coalesce(coalesce(row_new, row_old) ->> 'id', coalesce(row_new, row_old) ->> 'order_id',
                  coalesce(row_new, row_old) ->> 'profile_id', coalesce(row_new, row_old) ->> 'code');
  insert into admin_audit (actor_id, actor_name, actor_role, actor_team, action, entity, entity_id, changes)
  values (me.id, coalesce(me.full_name, me.email), me.role, me.staff_team, lower(tg_op), tg_table_name, rid, diff);
  return null;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'restaurants', 'orders', 'delivery_drivers', 'withdrawals', 'partner_deposits',
    'identity_documents', 'deposit_movements', 'deposit_refunds', 'deposit_accounts',
    'profiles', 'reviews', 'promo_codes', 'platform_settings', 'subscriptions', 'team'
  ] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists zz_audit on public.%I', t);
    execute format('create trigger zz_audit after insert or update or delete on public.%I for each row execute procedure log_admin_action()', t);
  end loop;
end $$;
