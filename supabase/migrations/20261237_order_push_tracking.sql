-- Order tracking on the lock screen (Android): every step of an order now
-- names the restaurant and links to the order (/mes-commandes?order=<id>).
-- send-push reads that id and sends the push with an Android tag
-- "order-<id>", so each step REPLACES the previous notification instead of
-- stacking: one notification that follows the order until it is delivered.
-- The app opens the order itself when it is tapped.
--
-- Needs 20261219_picked_up.sql (picked_up_at, mark_picked_up) applied first.

create or replace function notify_order_status()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_restaurant text;
  v_title text;
  v_body text;
  v_ref text := '#' || upper(left(new.id::text, 8));
begin
  if old.status is not distinct from new.status or new.customer_id is null then
    return new;
  end if;

  select name into v_restaurant from restaurants where id = new.restaurant_id;
  v_restaurant := coalesce(nullif(trim(v_restaurant), ''), 'DiaTable');

  case new.status
    when 'confirmed' then
      v_title := 'Commande confirmée';
      v_body := v_restaurant || ' a accepté votre commande ' || v_ref || '.';
    when 'preparing' then
      v_title := 'En cuisine';
      v_body := v_restaurant || ' prépare votre commande ' || v_ref || '.';
    when 'ready' then
      if new.delivery_mode = 'pickup' then
        v_title := 'Prête à retirer';
        v_body := 'Votre commande ' || v_ref || ' vous attend chez ' || v_restaurant || '.';
      else
        v_title := 'Prête, en attente du livreur';
        v_body := 'Votre commande ' || v_ref || ' est prête chez ' || v_restaurant || '.';
      end if;
    when 'delivered' then
      v_title := case when new.delivery_mode = 'pickup' then 'Commande récupérée' else 'Commande livrée' end;
      v_body := 'Bon appétit ! Votre avis sur ' || v_restaurant || ' aide les autres clients.';
    when 'cancelled' then
      v_title := 'Commande annulée';
      v_body := 'Votre commande ' || v_ref || ' chez ' || v_restaurant || ' a été annulée.';
    else
      v_title := 'Commande ' || new.status;
      v_body := 'Votre commande ' || v_ref || ' a été mise à jour.';
  end case;

  insert into notifications (user_id, type, title, body, link)
  values (new.customer_id, 'order', v_title || ' · ' || v_restaurant, v_body, '/mes-commandes?order=' || new.id);

  return new;
end;
$$;

-- Same as 20261219, only the notification changes (title, link).
create or replace function mark_picked_up(p_order_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_restaurant text;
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
    select name into v_restaurant from restaurants where id = v_order.restaurant_id;
    insert into notifications (user_id, type, title, body, link)
    values (v_order.customer_id, 'order',
            'En route · ' || coalesce(nullif(trim(v_restaurant), ''), 'DiaTable'),
            coalesce(nullif(trim(v_order.driver_name), ''), 'Votre livreur') || ' a récupéré votre commande et arrive.',
            '/mes-commandes?order=' || v_order.id);
  end if;
end;
$$;

revoke all on function mark_picked_up(uuid) from public, anon;
grant execute on function mark_picked_up(uuid) to authenticated;
