-- Vendor inbox: show who wrote (owner report 2026-12-20, "Client" everywhere).
--
-- The site and the app read the customer's name through
-- profiles!conversations_customer_id_fkey(full_name), but profiles are only
-- readable by their owner and staff: for the vendor the join is empty and
-- every conversation reads "Client".
--
-- The vendor already sees the customer's name on each order
-- (orders.customer_name). The conversation now carries that name too:
-- conversations.customer_name, always computed by the trigger below (never
-- taken from the client), from the profile, or else from the customer's
-- latest order at that table. A profile rename updates the conversations.
--
-- Apply after 20261240. Safe to run twice.

alter table conversations add column if not exists customer_name text;

create or replace function conversation_customer_name(p_customer uuid, p_restaurant uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select nullif(trim(p.full_name), '') from profiles p where p.id = p_customer),
    (select nullif(trim(o.customer_name), '') from orders o
      where o.customer_id = p_customer and o.restaurant_id = p_restaurant
      order by o.created_at desc limit 1)
  );
$$;
revoke all on function conversation_customer_name(uuid, uuid) from public, anon, authenticated;

create or replace function set_conversation_customer_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.customer_name := conversation_customer_name(new.customer_id, new.restaurant_id);
  return new;
end;
$$;

drop trigger if exists set_conversation_customer_name on conversations;
create trigger set_conversation_customer_name
  before insert or update on conversations
  for each row execute procedure set_conversation_customer_name();

-- A customer who changes their name: their conversations follow.
create or replace function sync_conversation_customer_name()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.full_name is distinct from old.full_name then
    update conversations set customer_name = null where customer_id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists sync_conversation_customer_name on profiles;
create trigger sync_conversation_customer_name
  after update of full_name on profiles
  for each row execute procedure sync_conversation_customer_name();

-- Existing conversations (the trigger computes the name).
update conversations set customer_name = null where customer_name is null;
