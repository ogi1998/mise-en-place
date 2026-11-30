-- #82 Security: lock down personal data (guests, bookings, booking_tables, vouchers).
--
-- Before: several policies were USING (true) / WITH CHECK (true), so anyone with the
-- public anon key (or any guest who signed in to the widget) could read every guest,
-- booking and voucher code of every restaurant, and insert rows directly.
--
-- After:
--   * anon / guests have NO direct access to these four tables. The widget goes
--     through Next.js API routes that use the server-only service-role client
--     (src/lib/supabase-admin.ts) and do their own checks.
--   * managers keep access to their own restaurant only (existing policies), plus
--     new guest policies scoped through bookings.
--
-- DEPLOY ORDER: apply only AFTER the code from #82 is live on production, because
-- the old widget code relies on the anon policies dropped here.

-- ─── guests ──────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "guests_anon_select"          ON public.guests;
DROP POLICY IF EXISTS "guests_anon_insert"          ON public.guests;
DROP POLICY IF EXISTS "guests_authenticated_select" ON public.guests;
DROP POLICY IF EXISTS "guests_authenticated_insert" ON public.guests;
DROP POLICY IF EXISTS "guests_authenticated_update" ON public.guests;
DROP POLICY IF EXISTS "guests_manager_update"       ON public.guests;

-- A manager may see / edit a guest only if that guest has at least one booking
-- in the manager's restaurant. (guests has no restaurant_id; bookings links them.)
CREATE POLICY "guests_manager_select" ON public.guests
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.guest_id = guests.id
        AND b.restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

CREATE POLICY "guests_manager_update" ON public.guests
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.guest_id = guests.id
        AND b.restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid())
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.bookings b
      WHERE b.guest_id = guests.id
        AND b.restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

-- ─── bookings ────────────────────────────────────────────────────────────────
-- Kept: "managers can manage own bookings" (scoped by restaurant_id).
-- The guest-side policies below also referenced `guests`; with the new guests
-- policy referencing `bookings`, keeping them would cause infinite RLS recursion.
DROP POLICY IF EXISTS "public can insert bookings"                 ON public.bookings;
DROP POLICY IF EXISTS "public can view bookings for slot checking" ON public.bookings;
DROP POLICY IF EXISTS "auth_insert_bookings"                       ON public.bookings;
DROP POLICY IF EXISTS "auth_insert_booking"                        ON public.bookings;
DROP POLICY IF EXISTS "auth_select_bookings"                       ON public.bookings;
DROP POLICY IF EXISTS "auth_select_own_bookings"                   ON public.bookings;

-- ─── booking_tables ──────────────────────────────────────────────────────────
-- Kept: "managers can manage own booking tables" (scoped by restaurant_id).
DROP POLICY IF EXISTS "public can insert booking_tables" ON public.booking_tables;
DROP POLICY IF EXISTS "auth_insert_booking_tables"       ON public.booking_tables;
DROP POLICY IF EXISTS "auth_insert_booking_table"        ON public.booking_tables;
DROP POLICY IF EXISTS "auth_select_booking_tables"       ON public.booking_tables;

-- ─── vouchers ────────────────────────────────────────────────────────────────
-- Kept: "vouchers_manager_all" (scoped by restaurant_id).
DROP POLICY IF EXISTS "vouchers_anon_select" ON public.vouchers;
DROP POLICY IF EXISTS "vouchers_anon_insert" ON public.vouchers;
