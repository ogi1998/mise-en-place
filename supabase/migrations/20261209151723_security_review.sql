-- #97 Security review: rules that let people read or change more than the app needs. The app never relies on any of them:
-- guest pages read restaurants on the server with the secret key, profiles are never written from the app, guests rows
-- only by server routes, and the old v4 tables below are read only by managers of their own restaurant.

-- A manager could change their own profile, every column: e.g. move to another restaurant (restaurant_id).
DROP POLICY "managers can update own profile" ON public.profiles;

-- Anyone with the public key could read every restaurant's whole row: business details, IBAN, the owner's email, settings.
DROP POLICY "anon_select_restaurants" ON public.restaurants;

-- A manager could change the shared guest row (name, email, phone) of anyone who also booked with them, for every
-- restaurant. Staff notes are in guest_book since #60; contact details change only through the server.
DROP POLICY "guests_manager_update" ON public.guests;

-- Old v4 tables, readable by any visitor and any signed-in user across restaurants. Managers keep their own policy.
DROP POLICY "public can view active tables" ON public.tables;
DROP POLICY "auth_select_tables" ON public.tables;
DROP POLICY "public can view special days" ON public.special_days;
DROP POLICY "auth_select_special_days" ON public.special_days;
DROP POLICY "public can view weekly schedules" ON public.weekly_schedules;
DROP POLICY "auth_select_weekly_schedules" ON public.weekly_schedules;
DROP POLICY "public can view booking rules" ON public.booking_rules;
DROP POLICY "auth_select_booking_rules" ON public.booking_rules;
