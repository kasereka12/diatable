-- "Récupérée" becomes a real step, so the customer sees
-- En préparation → En attente de récupération → En route → Livrée.
--
-- orders.picked_up_at: set when the driver taps "Récupérée"
-- (mark_picked_up). The customer is told the order is on its way.

alter table orders add column if not exists picked_up_at timestamptz;

create or replace function mark_picked_up(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found or v_order.driver_id is null
     or v_order.driver_id not in (select my_active_driver_ids()) then
    raise exception 'not your run' using errcode = '42501';
  end if;
  if v_order.status in ('delivered', 'cancelled') or v_order.picked_up_at is not null then
    return;
  end if;

  update orders set picked_up_at = now() where id = p_order_id;

  if v_order.customer_id is not null then
    insert into notifications (user_id, type, title, body, link)
    values (v_order.customer_id, 'order', 'Votre commande est en route',
            coalesce(nullif(trim(v_order.driver_name), ''), 'Votre livreur') || ' a récupéré votre commande #' || left(v_order.id::text, 8) || '.',
            '/mes-commandes');
  end if;
end;
$$;

revoke all on function mark_picked_up(uuid) from public, anon;
grant execute on function mark_picked_up(uuid) to authenticated;

-- "ready" means waiting for the driver now, not on its way.
create or replace function notify_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  status_labels jsonb := '{"confirmed":"confirmée","preparing":"en préparation","ready":"prête, en attente du livreur","delivered":"livrée","cancelled":"annulée"}'::jsonb;
  label text;
begin
  if old.status is distinct from new.status then
    label := case
      when new.status = 'ready' and new.delivery_mode = 'pickup' then 'prête à retirer'
      else coalesce(status_labels->>new.status, new.status)
    end;

    insert into notifications (user_id, type, title, body, link)
    values (
      new.customer_id,
      'order',
      'Commande ' || label,
      'Votre commande #' || left(new.id::text, 8) || ' est maintenant ' || label || '.',
      '/mes-commandes'
    );
  end if;

  return new;
end;
$$;
