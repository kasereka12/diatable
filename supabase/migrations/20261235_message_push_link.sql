-- Message notifications (and so their push) name the restaurant when the
-- restaurant writes, and link straight to the conversation: the web opens
-- /messages?conv=<id> (MessagingPanel), the app maps it to /conversation/<id>.
-- Same trigger as 20260330, only the title and the link change.

create or replace function notify_new_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  conv record;
  recipient uuid;
  sender_name text;
begin
  select * into conv from conversations where id = new.conversation_id;

  if new.sender_id = conv.customer_id then
    recipient := conv.vendor_id;
    select full_name into sender_name from profiles where id = new.sender_id;
  else
    recipient := conv.customer_id;
    -- The customer talks to a table, not to a person.
    select name into sender_name from restaurants where id = conv.restaurant_id;
    if sender_name is null then
      select full_name into sender_name from profiles where id = new.sender_id;
    end if;
  end if;

  if recipient is not null then
    insert into notifications (user_id, type, title, body, link)
    values (
      recipient,
      'message',
      'Nouveau message de ' || coalesce(nullif(trim(sender_name), ''), 'un utilisateur'),
      left(new.content, 100),
      '/messages?conv=' || new.conversation_id
    );
  end if;

  update conversations
  set last_message = left(new.content, 100),
      last_message_at = now()
  where id = new.conversation_id;

  return new;
end;
$$;
