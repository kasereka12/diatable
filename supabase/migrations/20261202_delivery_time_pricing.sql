-- Delivery fee by time of day.
--
-- The fee stays distance-based (platform_settings: base fee + price per km,
-- capped) and is multiplied by the multiplier of the time slot the order is
-- placed in, Casablanca time. The cap is multiplied too, so long distances
-- also pay the surcharge but stay bounded:
--   fee = round( multiplier × min(base + per_km × distance_km, max_fee) )
-- Outside every active slot the multiplier is 1.
--
-- Slots are minutes since midnight. A slot whose start is after its end
-- crosses midnight (e.g. 23:00 → 06:00). Admins can edit them; everyone can
-- read them (the apps show the same estimate the server charges).

create table if not exists delivery_time_slots (
  id            uuid primary key default gen_random_uuid(),
  label         text not null,
  start_minute  smallint not null check (start_minute between 0 and 1439),
  end_minute    smallint not null check (end_minute between 0 and 1440),
  multiplier    numeric(4,2) not null check (multiplier >= 1 and multiplier <= 5),
  active        boolean not null default true,
  created_at    timestamptz default now()
);

alter table delivery_time_slots enable row level security;

drop policy if exists "Tout le monde peut lire les créneaux" on delivery_time_slots;
create policy "Tout le monde peut lire les créneaux"
  on delivery_time_slots for select using (true);

drop policy if exists "Admin gère les créneaux" on delivery_time_slots;
create policy "Admin gère les créneaux"
  on delivery_time_slots for all using (is_admin()) with check (is_admin());

-- Initial slots (owner's choice, 2026-12-01).
insert into delivery_time_slots (label, start_minute, end_minute, multiplier)
select * from (values
  ('Déjeuner', 12 * 60,      14 * 60 + 30, 1.20),
  ('Dîner',    19 * 60,      22 * 60 + 30, 1.30),
  ('Nuit',     23 * 60,       6 * 60,      1.50)
) as v(label, start_minute, end_minute, multiplier)
where not exists (select 1 from delivery_time_slots);
