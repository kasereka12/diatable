-- Orders for later, and the vendor's reminder.
--
-- orders.scheduled_for: when the customer wants the order (start of a
-- 30-minute slot). create-order checks it (20 min to 48 h ahead). A cron job
-- reminds the vendor once, when it is time to start cooking: scheduled time
-- minus preparation time minus 15 minutes for the ride.

alter table orders add column if not exists scheduled_for timestamptz;
alter table orders add column if not exists schedule_reminded_at timestamptz;

create index if not exists idx_orders_scheduled_pending
  on orders (scheduled_for)
  where scheduled_for is not null and schedule_reminded_at is null;

-- New order notification says when a scheduled order is wanted.
create or replace function notify_new_order()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  vendor uuid;
  rest_name text;
begin
  select r.owner_id, r.name into vendor, rest_name
  from restaurants r where r.id = new.restaurant_id;

  if vendor is not null then
    insert into notifications (user_id, type, title, body, link)
    values (
      vendor,
      'order',
      case when new.scheduled_for is null then 'Nouvelle commande reçue' else 'Nouvelle commande programmée' end,
      'Commande #' || left(new.id::text, 8) || ' pour ' || rest_name
        || case when new.scheduled_for is null then ''
                else ', pour le ' || to_char(new.scheduled_for at time zone 'Africa/Casablanca', 'DD/MM à HH24:MI') end,
      '/tableau-de-bord?section=commandes'
    );
  end if;

  return new;
end;
$$;

create or replace function remind_scheduled_orders()
returns void language plpgsql security definer set search_path = public as $$
declare
  o record;
begin
  for o in
    select ord.id, ord.scheduled_for, r.owner_id, r.name
    from orders ord
    join restaurants r on r.id = ord.restaurant_id
    where ord.scheduled_for is not null
      and ord.schedule_reminded_at is null
      and ord.status in ('pending', 'confirmed')
      and now() >= ord.scheduled_for
                   - make_interval(mins => coalesce(ord.estimated_prep_min, r.prep_time_max, 30) + 15)
    for update of ord skip locked
  loop
    if o.owner_id is not null then
      insert into notifications (user_id, type, title, body, link)
      values (
        o.owner_id, 'order', 'À préparer maintenant',
        'Commande programmée #' || left(o.id::text, 8) || ' attendue à '
          || to_char(o.scheduled_for at time zone 'Africa/Casablanca', 'HH24:MI') || '.',
        '/tableau-de-bord?section=commandes'
      );
    end if;
    update orders set schedule_reminded_at = now() where id = o.id;
  end loop;
end;
$$;

revoke all on function remind_scheduled_orders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.unschedule('remind-scheduled-orders')
      where exists (select 1 from cron.job where jobname = 'remind-scheduled-orders');
    perform cron.schedule('remind-scheduled-orders', '* * * * *', 'select remind_scheduled_orders();');
  end if;
end;
$$;
