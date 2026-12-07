-- Drivers a restaurant creates from its dashboard are usable at once: the
-- restaurant vouches for them (create-internal-driver now inserts them
-- active). Those created before stayed inactive, waiting for an admin, so
-- they never showed in "Assigner un livreur". Activate them, except the
-- suspended ones.

update delivery_drivers
   set is_active = true
 where type = 'restaurant'
   and not is_active
   and not is_suspended;
