-- Phone accounts can add an e-mail later (app: Compte → E-mail, or the
-- welcome screen). Supabase changes auth.users.email only once the
-- confirmation link is clicked; this copies it to profiles.email, which the
-- mails read. The profiles UPDATE then triggers the welcome mail
-- (account-email, webhook on profiles UPDATE).

create or replace function sync_profile_email()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.email is distinct from old.email and new.email is not null then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_email_changed on auth.users;
create trigger on_auth_email_changed
  after update of email on auth.users
  for each row execute function sync_profile_email();
