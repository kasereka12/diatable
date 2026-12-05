-- orders.driver_id must reference delivery_drivers(id), as every function,
-- trigger, the web and the app assume (20260517_delivery_drivers). On some
-- databases a constraint of the same name had been created by hand against
-- profiles(id) first, so the original ADD CONSTRAINT never replaced it and
-- every driver assignment failed with "violates foreign key constraint
-- fk_orders_driver".

-- Rows written under the wrong constraint hold a profile id: map it to that
-- profile's driver row, and clear what matches nothing.
update orders o
set driver_id = d.id
from delivery_drivers d
where o.driver_id = d.profile_id
  and not exists (select 1 from delivery_drivers x where x.id = o.driver_id);

update orders
set driver_id = null
where driver_id is not null
  and not exists (select 1 from delivery_drivers d where d.id = orders.driver_id);

alter table orders drop constraint if exists fk_orders_driver;
alter table orders
  add constraint fk_orders_driver
  foreign key (driver_id) references delivery_drivers(id) on delete set null;
