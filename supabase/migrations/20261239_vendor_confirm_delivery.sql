-- The restaurant can close a delivery run itself, with the customer's code
-- (owner decision, 2026-12-15): useful when its driver has no app or forgot.
-- Same code, same 5-try counter and lock as confirm_delivery() for drivers;
-- closing the order without the code stays refused (guard_party_order_update).

create or replace function vendor_confirm_delivery(p_order_id uuid, p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_code  order_delivery_codes%rowtype;
  v_max   constant integer := 5;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found or not exists (
    select 1 from restaurants r where r.id = v_order.restaurant_id and r.owner_id = auth.uid()
  ) then
    raise exception 'not your order' using errcode = '42501';
  end if;
  if v_order.status = 'delivered' then
    return jsonb_build_object('result', 'ok');
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'order cancelled' using errcode = '22023';
  end if;
  if v_order.status not in ('ready', 'preparing', 'confirmed') then
    raise exception 'order not accepted yet' using errcode = '22023';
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
               'Code de remise faux 5 fois sur la commande #' || upper(left(p_order_id::text, 8)) || ' (saisi par le restaurant). À vérifier avec le restaurant et le client.',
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

revoke all on function vendor_confirm_delivery(uuid, text) from public, anon;
grant execute on function vendor_confirm_delivery(uuid, text) to authenticated;
