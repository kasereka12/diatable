-- Runs are handed over in the order received: a driver can only close the
-- oldest of their runs in progress. confirm_delivery() refuses another one
-- with "not_first". (Vendors and admins closing an order are not affected.)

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

  -- Oldest run first.
  if exists (
    select 1 from orders o
    where o.driver_id = v_order.driver_id
      and o.id <> v_order.id
      and o.status not in ('delivered', 'cancelled')
      and (o.created_at, o.id) < (v_order.created_at, v_order.id)
  ) then
    return jsonb_build_object('result', 'not_first');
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
