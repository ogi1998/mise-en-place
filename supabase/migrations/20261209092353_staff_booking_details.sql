-- #76: what staff write when they add a booking in the side panel.

-- Allergies as staff type them (the EU allergen list in `allergens` stays for older bookings), and the occasion.
ALTER TABLE public.bookings
  ADD COLUMN allergy_note text CHECK (char_length(allergy_note) <= 300),
  ADD COLUMN occasion text CHECK (char_length(occasion) <= 60);

-- Staff may add a booking with only the guest's name (a walk-in, a call without a number), so a guest no longer needs an
-- email or phone. The rule came with the old app; the guest pages always have the email of the sign-in.
ALTER TABLE public.guests DROP CONSTRAINT guests_email_or_phone;

-- "Came by": email is new. 'manual' is shown as "Other".
ALTER TABLE public.bookings DROP CONSTRAINT bookings_source_check;
ALTER TABLE public.bookings ADD CONSTRAINT bookings_source_check CHECK (source IN ('online', 'walk_in', 'phone', 'email', 'manual'));

-- Erasing a guest (erase_guest() sets erased_at) clears these too, so that function needs no new copy.
CREATE FUNCTION public.clear_erased_booking() RETURNS trigger
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  IF NEW.erased_at IS NOT NULL AND OLD.erased_at IS NULL THEN
    NEW.allergy_note := NULL;
    NEW.occasion := NULL;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER clear_erased_booking BEFORE UPDATE OF erased_at ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.clear_erased_booking();

-- As before, with the allergies and occasion: they are notes about the guest too.
CREATE OR REPLACE FUNCTION public.clear_old_guest_notes() RETURNS void
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_until date := (now() AT TIME ZONE 'Europe/Ljubljana')::date - 30;
BEGIN
  UPDATE public.bookings SET notes = NULL, internal_notes = NULL, guest_message = NULL, allergens = NULL, allergy_note = NULL, occasion = NULL
  WHERE booking_date <= v_until
    AND (notes IS NOT NULL OR internal_notes IS NOT NULL OR guest_message IS NOT NULL OR allergens IS NOT NULL OR allergy_note IS NOT NULL OR occasion IS NOT NULL);

  -- Events first, in one order, like expire_unpaid_signups().
  PERFORM 1 FROM public.events e
  WHERE e.date <= v_until AND EXISTS (SELECT 1 FROM public.event_signups s WHERE s.event_id = e.id AND s.note IS NOT NULL)
  ORDER BY e.id
  FOR NO KEY UPDATE;
  UPDATE public.event_signups s SET note = NULL
  FROM public.events e
  WHERE e.id = s.event_id AND e.date <= v_until AND s.note IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.clear_old_guest_notes() FROM PUBLIC, anon, authenticated, service_role;

-- Known guests while staff type a name: the guest book first, then earlier bookings (not declined), one per person
-- (by email, else phone, else name), accents ignored. For the manager's own restaurant only.
CREATE FUNCTION public.suggest_guests(p_query text)
RETURNS TABLE (name text, email text, phone text, language text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH me AS (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()),
  q AS (SELECT '%' || translate(public.search_fold(trim(p_query)), '%_\', '') || '%' AS pattern),
  found AS (
    SELECT 0 AS rank, b.name, nullif(lower(trim(b.email)), '') AS email, nullif(trim(b.phone), '') AS phone, b.language, b.updated_at AS at
    FROM me JOIN public.guest_book b ON b.restaurant_id = me.restaurant_id CROSS JOIN q
    WHERE public.search_fold(b.name) LIKE q.pattern OR public.search_fold(b.email) LIKE q.pattern
    UNION ALL
    SELECT 1, trim(concat_ws(' ', g.first_name, g.last_name)), nullif(lower(trim(g.email)), ''), nullif(trim(g.phone), ''), x.language, x.created_at
    FROM me JOIN public.bookings x ON x.restaurant_id = me.restaurant_id JOIN public.guests g ON g.id = x.guest_id CROSS JOIN q
    WHERE x.status <> 'declined' AND x.erased_at IS NULL
      AND (public.search_fold(concat_ws(' ', g.first_name, g.last_name)) LIKE q.pattern OR public.search_fold(g.email) LIKE q.pattern)
  ),
  people AS (
    SELECT DISTINCT ON (coalesce(f.email, public.phone_key(f.phone), public.search_fold(f.name))) f.*
    FROM found f
    ORDER BY coalesce(f.email, public.phone_key(f.phone), public.search_fold(f.name)), f.rank, f.at DESC
  )
  SELECT p.name, p.email, p.phone, p.language FROM people p WHERE length(trim(p_query)) >= 2 ORDER BY p.rank, p.at DESC LIMIT 3
$$;

REVOKE ALL ON FUNCTION public.suggest_guests(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.suggest_guests(text) TO authenticated;
