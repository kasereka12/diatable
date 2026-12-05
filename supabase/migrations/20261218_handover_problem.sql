-- A customer who cannot be reached must not block the driver's other runs.
--
-- report_handover_problem(order, reason): the driver reports the customer
-- (no answer, not at the address, address not found). The run goes to the
-- end of the driver's queue: its place is now the report time instead of the
-- order time, so the next run can be handed over. Once per run. The customer
-- and the admins are told.
-- confirm_delivery() uses the same queue order.

alter table orders
  add column if not exists handover_deferred_at  timestamptz,
  add column if not exists handover_defer_reason text
    check (handover_defer_reason is null or handover_defer_reason in ('no_answer', 'absent', 'address'));

-- Place of a run in its driver's queue.
create or replace function handover_queue_key(o orders)
returns timestamptz language sql immutable as $$
  select coalesce(o.handover_deferred_at, o.created_at)
$$;

create or replace function report_handover_problem(p_order_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_label text;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found or v_order.driver_id is null
     or v_order.driver_id not in (select my_active_driver_ids()) then
    raise exception 'not your run' using errcode = '42501';
  end if;
  if v_order.status in ('delivered', 'cancelled') then
    raise exception 'run finished' using errcode = '22023';
  end if;
  if v_order.handover_deferred_at is not null then
    raise exception 'already_reported' using errcode = 'P0001';
  end if;
  if p_reason not in ('no_answer', 'absent', 'address') then
    raise exception 'bad reason' using errcode = '22023';
  end if;

  update orders
    set handover_deferred_at = now(), handover_defer_reason = p_reason
    where id = p_order_id;

  v_label := case p_reason
    when 'no_answer' then 'ne répond pas au téléphone'
    when 'absent' then 'absent à l''adresse'
    else 'adresse introuvable' end;

  if v_order.customer_id is not null then
    insert into notifications (user_id, type, title, body, link)
    values (v_order.customer_id, 'order', 'Votre livreur n''arrive pas à vous joindre',
            'Il repassera après ses autres livraisons. Gardez votre téléphone à portée de main.', '/mes-commandes');
  end if;

  insert into notifications (user_id, type, title, body, link)
  select p.id, 'order', 'Remise reportée',
         'Commande #' || upper(left(p_order_id::text, 8)) || ' : client ' || v_label || ', course mise en fin de file.', '/admin'
  from profiles p where p.role = 'admin';
end;
$$;

revoke all on function report_handover_problem(uuid, text) from public, anon;
grant execute on function report_handover_problem(uuid, text) to authenticated;

-- Hand-over in queue order (report time for reported runs).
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

  -- First in the queue only.
  if exists (
    select 1 from orders o
    where o.driver_id = v_order.driver_id
      and o.id <> v_order.id
      and o.status not in ('delivered', 'cancelled')
      and (handover_queue_key(o), o.id) < (handover_queue_key(v_order), v_order.id)
  ) then
    return jsonb_build_object('result', 'not_first');
  end if;

  select * into v_code from order_delivery_codes where order_id = p_order_id for update;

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
