-- The customer gets one e-mail when the restaurant confirms the order
-- (Edge Function order-email, called by a Database Webhook on orders UPDATE).
-- This column makes sure it is sent only once.

alter table orders add column if not exists confirmation_email_sent_at timestamptz;
