-- Performance: indexes for the reads the apps make most, and row-level
-- security that evaluates the signed-in user once per query instead of
-- once per row. No change to who can see or write what.

-- ── 1. Missing indexes ───────────────────────────────────────────────────

-- Chat: messages of a conversation, newest first (fetchMessages, realtime).
create index if not exists idx_messages_conversation_created
  on messages (conversation_id, created_at desc);
-- Unread badge: unread messages per conversation (fetchUnreadByConversation).
create index if not exists idx_messages_unread
  on messages (conversation_id) where is_read = false;

-- Inbox: "customer_id = me OR vendor_id = me", most recent first.
-- (customer_id, restaurant_id) is already unique; these serve the OR + sort.
create index if not exists idx_conversations_customer_last
  on conversations (customer_id, last_message_at desc);
create index if not exists idx_conversations_vendor_last
  on conversations (vendor_id, last_message_at desc);

-- Notifications: the user's list, newest first, and the unread count.
create index if not exists idx_notifications_user_created
  on notifications (user_id, created_at desc);
create index if not exists idx_notifications_user_unread
  on notifications (user_id) where is_read = false;

-- Order lines: read with every order (order_items embedded in each select).
create index if not exists idx_order_items_order
  on order_items (order_id);

-- Vendor orders: by table, newest first (live list, dashboard, today's done).
create index if not exists idx_orders_restaurant_created
  on orders (restaurant_id, created_at desc);
create index if not exists idx_orders_restaurant_updated
  on orders (restaurant_id, updated_at desc);

-- Driver space: the signed-in driver's row (fetchMyDriver, RLS helpers).
create index if not exists idx_delivery_drivers_profile
  on delivery_drivers (profile_id) where profile_id is not null;

-- Listings: "has a promo" flag computed for every table of the list.
create index if not exists idx_menu_items_promo
  on menu_items (restaurant_id) where is_available and promo_price is not null;

-- Search by name or cuisine ("ilike %term%"): trigram indexes.
create extension if not exists pg_trgm with schema extensions;
create index if not exists idx_restaurants_name_trgm
  on restaurants using gin (name gin_trgm_ops);
create index if not exists idx_restaurants_cuisine_label_trgm
  on restaurants using gin (cuisine_label gin_trgm_ops);

-- Partner money: refunds and subscription payments per person.
create index if not exists idx_deposit_refunds_profile
  on deposit_refunds (profile_id);
create index if not exists idx_subscription_payments_vendor
  on subscription_payments (vendor_id);

-- ── 2. Row-level security: auth.uid() and is_admin() once per query ──────
-- Written as a bare call, Postgres may run auth.uid() / is_admin() for each
-- row it checks. Wrapped in a sub-select, they run once per query (Supabase
-- advisor "auth_rls_initplan"). Same expressions, same results.
do $$
declare
  p record;
  new_qual text;
  new_check text;
begin
  for p in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
  loop
    new_qual := p.qual;
    new_check := p.with_check;
    if new_qual is not null and new_qual !~* 'select auth\.uid\(\)' then
      new_qual := regexp_replace(new_qual, 'auth\.uid\(\)', '(select auth.uid())', 'g');
    end if;
    if new_check is not null and new_check !~* 'select auth\.uid\(\)' then
      new_check := regexp_replace(new_check, 'auth\.uid\(\)', '(select auth.uid())', 'g');
    end if;
    if new_qual is not null and new_qual !~* 'select is_admin\(\)' then
      new_qual := regexp_replace(new_qual, '\mis_admin\(\)', '(select is_admin())', 'g');
    end if;
    if new_check is not null and new_check !~* 'select is_admin\(\)' then
      new_check := regexp_replace(new_check, '\mis_admin\(\)', '(select is_admin())', 'g');
    end if;

    if new_qual is distinct from p.qual then
      execute format('alter policy %I on %I.%I using (%s)', p.policyname, p.schemaname, p.tablename, new_qual);
    end if;
    if new_check is distinct from p.with_check then
      execute format('alter policy %I on %I.%I with check (%s)', p.policyname, p.schemaname, p.tablename, new_check);
    end if;
  end loop;
end;
$$;

-- Fresh statistics so the planner uses the new indexes right away.
analyze messages;
analyze conversations;
analyze notifications;
analyze order_items;
analyze orders;
analyze delivery_drivers;
analyze menu_items;
analyze restaurants;
