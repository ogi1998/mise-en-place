-- #59, part 2: packages. Guests add one to a table booking; staff accept, the guest pays by bank transfer, then it is confirmed.

-- How many people one package is for. Its price is for the whole package, and daily_limit counts packages.
ALTER TABLE public.events ADD COLUMN people_per_package smallint NOT NULL DEFAULT 2 CHECK (people_per_package BETWEEN 1 AND 8);

ALTER TABLE public.bookings
  -- A package that was booked can't be deleted, only cancelled.
  ADD COLUMN package_id uuid REFERENCES public.events (id),
  ADD COLUMN package_count smallint CHECK (package_count BETWEEN 1 AND 8),
  -- For all of them together, as the guest saw it.
  ADD COLUMN package_cents integer CHECK (package_cents > 0),
  ADD COLUMN paid_at timestamptz,
  -- Until then the booking waits for the payment.
  ADD COLUMN payment_due_at timestamptz,
  -- Set by the app once it has told people that the payment didn't arrive.
  ADD COLUMN expiry_handled_at timestamptz,
  ADD CONSTRAINT bookings_package_check CHECK (num_nulls(package_id, package_count, package_cents) IN (0, 3)),
  ADD CONSTRAINT bookings_payment_check CHECK (status <> 'awaiting_payment' OR (package_id IS NOT NULL AND payment_due_at IS NOT NULL)),
  DROP CONSTRAINT bookings_status_check,
  ADD CONSTRAINT bookings_status_check CHECK (status IN ('requested', 'awaiting_payment', 'confirmed', 'seated', 'no_show', 'cancelled', 'declined')),
  DROP CONSTRAINT bookings_previous_status_check,
  ADD CONSTRAINT bookings_previous_status_check CHECK (previous_status IN ('requested', 'awaiting_payment', 'confirmed', 'seated'));

CREATE INDEX bookings_package_idx ON public.bookings (package_id, booking_date) WHERE package_id IS NOT NULL;
CREATE INDEX bookings_payment_due_idx ON public.bookings (payment_due_at) WHERE status = 'awaiting_payment';

-- As before, plus the status awaiting_payment, and packages with their daily limit (package_full).
CREATE OR REPLACE FUNCTION public.guard_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  c_holds_place CONSTANT text[] := ARRAY['requested', 'awaiting_payment', 'confirmed', 'seated'];
  v_takes_places boolean;
  v_takes_packages boolean;
  v_daily_limit integer;
  v_taken integer;
  v_limit integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_takes_places := NEW.status = ANY (c_holds_place);
    v_takes_packages := v_takes_places;
    NEW.previous_status := NULL;
    -- A package is paid in advance, after staff accepted the request.
    IF NEW.package_id IS NOT NULL AND NEW.status <> 'requested' THEN RAISE EXCEPTION 'booking_status_not_allowed'; END IF;
    NEW.paid_at := NULL;
    NEW.payment_due_at := NULL;
    IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
    -- Guests can't go over the limit, whatever is sent.
    IF NEW.source = 'online' THEN NEW.over_limit := false; END IF;
  ELSE
    NEW.booking_number := OLD.booking_number;
    NEW.previous_status := OLD.previous_status;
    -- What was ordered stays as the guest saw it.
    NEW.package_id := OLD.package_id;
    NEW.package_count := OLD.package_count;
    NEW.package_cents := OLD.package_cents;

    -- Only bookings that hold a place can be moved.
    IF (NEW.booking_date, NEW.start_time, NEW.end_time) IS DISTINCT FROM (OLD.booking_date, OLD.start_time, OLD.end_time)
      AND OLD.status <> ALL (c_holds_place) THEN
      RAISE EXCEPTION 'booking_not_movable';
    END IF;

    IF NEW.status = OLD.status THEN
      NULL;
    ELSIF OLD.status IN ('no_show', 'cancelled') THEN
      -- Undo: back to exactly the status before, until the end of the booking's day.
      IF NEW.status IS DISTINCT FROM OLD.previous_status OR OLD.booking_date < (now() AT TIME ZONE 'Europe/Ljubljana')::date THEN
        RAISE EXCEPTION 'booking_status_not_allowed';
      END IF;
      NEW.previous_status := NULL;
      NEW.cancelled_at := NULL;
      NEW.cancellation_reason := NULL;
      NEW.expiry_handled_at := NULL;
    ELSIF (OLD.status = 'requested' AND NEW.status IN ('declined', 'seated', 'no_show', 'cancelled'))
      -- With a package, confirmed only once it is paid.
      OR (OLD.status = 'requested' AND NEW.status = CASE WHEN NEW.package_id IS NULL THEN 'confirmed' ELSE 'awaiting_payment' END)
      OR (OLD.status = 'awaiting_payment' AND NEW.status = 'confirmed' AND NEW.paid_at IS NOT NULL)
      OR (OLD.status = 'awaiting_payment' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'confirmed' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'seated' AND NEW.status = 'cancelled') THEN
      IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
      IF NEW.status = 'cancelled' THEN NEW.cancelled_at := now(); END IF;
      IF NEW.status IN ('no_show', 'cancelled') THEN NEW.previous_status := OLD.status; END IF;
    ELSE
      RAISE EXCEPTION 'booking_status_not_allowed';
    END IF;

    v_takes_packages := NEW.status = ANY (c_holds_place) AND (OLD.status <> ALL (c_holds_place) OR NEW.booking_date <> OLD.booking_date);
    v_takes_places := NEW.status = ANY (c_holds_place)
      AND (OLD.status <> ALL (c_holds_place) OR NEW.booking_date <> OLD.booking_date OR NEW.party_size > OLD.party_size);
  END IF;

  IF v_takes_places THEN
    -- One at a time per day: whoever waits here counts the guests of the one before.
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.restaurant_id || ' ' || NEW.booking_date, 62));
    SELECT coalesce(sum(b.party_size), 0) INTO v_taken
    FROM public.bookings b
    WHERE b.restaurant_id = NEW.restaurant_id AND b.booking_date = NEW.booking_date AND b.status = ANY (c_holds_place) AND b.id <> NEW.id;
    v_taken := v_taken + public.event_guests_on(NEW.restaurant_id, NEW.booking_date);
    SELECT coalesce(l.guests, r.guest_limit) INTO v_limit
    FROM public.restaurants r LEFT JOIN public.guest_limits l ON l.restaurant_id = r.id AND l.date = NEW.booking_date
    WHERE r.id = NEW.restaurant_id;

    IF v_taken + NEW.party_size <= v_limit THEN
      NEW.over_limit := false;
    ELSIF NOT NEW.over_limit THEN
      RAISE EXCEPTION 'day_full';
    END IF;
  ELSE
    -- Nobody can set or remove the mark later.
    NEW.over_limit := TG_OP = 'UPDATE' AND OLD.over_limit;
  END IF;

  IF v_takes_packages AND NEW.package_id IS NOT NULL THEN
    -- Under the lock of the day from above: whoever takes packages takes places too.
    SELECT e.daily_limit INTO v_daily_limit
    FROM public.events e
    WHERE e.id = NEW.package_id AND e.restaurant_id = NEW.restaurant_id AND e.kind = 'package' AND (e.status = 'published' OR TG_OP = 'UPDATE')
    FOR SHARE;
    SELECT coalesce(sum(b.package_count), 0) INTO v_taken
    FROM public.bookings b
    WHERE b.package_id = NEW.package_id AND b.booking_date = NEW.booking_date AND b.status = ANY (c_holds_place) AND b.id <> NEW.id;
    IF v_daily_limit IS NULL OR v_taken + NEW.package_count > v_daily_limit THEN
      RAISE EXCEPTION 'package_full';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN NEW.booking_number := public.take_number(NEW.restaurant_id, 'booking'); END IF;
  RETURN NEW;
END;
$$;

-- As before; bookings waiting for a payment hold their places too.
CREATE OR REPLACE FUNCTION public.check_event_signup() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_event public.events;
  v_taken integer;
BEGIN
  IF TG_OP = 'UPDATE' AND (NEW.event_id, NEW.restaurant_id, NEW.reference) IS DISTINCT FROM (OLD.event_id, OLD.restaurant_id, OLD.reference) THEN
    RAISE EXCEPTION 'signup_is_fixed';
  END IF;

  SELECT * INTO v_event FROM public.events e WHERE e.id = NEW.event_id FOR NO KEY UPDATE;
  IF v_event.kind = 'package' THEN
    RAISE EXCEPTION 'package_has_no_signups'; -- packages belong to table bookings (#59)
  END IF;

  IF v_event.status = 'cancelled' AND NEW.state IN ('held', 'confirmed', 'waiting')
    AND (TG_OP = 'INSERT' OR OLD.state NOT IN ('held', 'confirmed', 'waiting')) THEN
    RAISE EXCEPTION 'event_cancelled';
  END IF;

  -- Marking a signup paid or moving it from held to confirmed takes nothing new.
  IF NEW.state IN ('held', 'confirmed')
    AND (TG_OP = 'INSERT' OR OLD.state NOT IN ('held', 'confirmed') OR NEW.places > OLD.places) THEN
    SELECT coalesce(sum(s.places), 0) INTO v_taken
    FROM public.event_signups s
    WHERE s.event_id = NEW.event_id AND s.id <> NEW.id AND s.state IN ('held', 'confirmed');
    IF v_taken + NEW.places > v_event.capacity THEN
      RAISE EXCEPTION 'event_full';
    END IF;

    -- A restaurant event shares the day's guest limit with table bookings. Same lock as guard_booking(), after the event's.
    IF v_event.kind = 'restaurant' AND v_event.date IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(NEW.restaurant_id || ' ' || v_event.date, 62));
      SELECT coalesce(sum(b.party_size), 0) + public.event_guests_on(NEW.restaurant_id, v_event.date, NEW.id) INTO v_taken
      FROM public.bookings b
      WHERE b.restaurant_id = NEW.restaurant_id AND b.booking_date = v_event.date AND b.status IN ('requested', 'awaiting_payment', 'confirmed', 'seated');
      IF v_taken + NEW.places > (
        SELECT coalesce(l.guests, r.guest_limit)
        FROM public.restaurants r LEFT JOIN public.guest_limits l ON l.restaurant_id = r.id AND l.date = v_event.date
        WHERE r.id = NEW.restaurant_id
      ) THEN
        RAISE EXCEPTION 'day_full';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.reference := public.take_number(NEW.restaurant_id, 'signup');
  END IF;
  RETURN NEW;
END;
$$;

-- As before; a booking that waits for a payment is a coming visit.
CREATE OR REPLACE FUNCTION public.erase_guest(p_restaurant_id uuid, p_entry uuid, p_guests uuid[], p_vouchers uuid[], p_signups uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_bookings uuid[];
  v_unused uuid[];
  v_logins uuid[];
  v_emails text[];
BEGIN
  -- Locked first, so nobody can book for this guest between the checks and the end. Events before signups, as everywhere.
  PERFORM 1 FROM public.guests g WHERE g.id = ANY (p_guests) ORDER BY g.id FOR UPDATE;
  PERFORM 1 FROM public.events e
  WHERE e.id IN (SELECT s.event_id FROM public.event_signups s WHERE s.id = ANY (p_signups) AND s.restaurant_id = p_restaurant_id)
  ORDER BY e.id FOR NO KEY UPDATE;
  PERFORM 1 FROM public.vouchers v WHERE v.id = ANY (p_vouchers) AND v.restaurant_id = p_restaurant_id ORDER BY v.id FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.guest_id = ANY (p_guests) AND b.restaurant_id = p_restaurant_id
      AND b.booking_date >= v_today AND b.status IN ('requested', 'awaiting_payment', 'confirmed', 'seated')
  ) OR EXISTS (
    SELECT 1 FROM public.event_signups s JOIN public.events e ON e.id = s.event_id
    WHERE s.id = ANY (p_signups) AND s.restaurant_id = p_restaurant_id AND s.state IN ('held', 'confirmed', 'waiting')
      -- An end before the start is on the next day. Without a date it is still to come.
      AND coalesce(e.date + CASE WHEN e.time_end <= e.time_start THEN 1 ELSE 0 END >= v_today, true)
  ) THEN
    RAISE EXCEPTION 'guest_has_coming_visit';
  END IF;
  IF EXISTS (SELECT 1 FROM public.vouchers v WHERE v.id = ANY (p_vouchers) AND v.restaurant_id = p_restaurant_id AND v.status = 'pending') THEN
    RAISE EXCEPTION 'guest_has_unpaid_voucher';
  END IF;

  SELECT coalesce(array_agg(b.id), '{}') INTO v_bookings
  FROM public.bookings b WHERE b.guest_id = ANY (p_guests) AND b.restaurant_id = p_restaurant_id;

  -- Notices to the owner stay: the log holds no text, only that one was sent.
  DELETE FROM public.messages m
  WHERE m.restaurant_id = p_restaurant_id AND m.audience = 'guest'
    AND (m.booking_id = ANY (v_bookings) OR m.voucher_id = ANY (p_vouchers) OR m.signup_id = ANY (p_signups));

  UPDATE public.bookings SET
    guest_id = NULL, notes = NULL, internal_notes = NULL, allergens = NULL, guest_message = NULL, marks = '{}', company_name = NULL, table_note = NULL,
    cancellation_reason = NULL, erased_at = now(), updated_at = now()
  WHERE id = ANY (v_bookings);

  -- The code stays valid: whoever was given the voucher can still use it.
  UPDATE public.vouchers SET
    buyer_name = 'Erased guest', buyer_email = '', buyer_phone = NULL, recipient_name = NULL, dedication = NULL, delivery_address = NULL,
    erased_at = now(), updated_at = now()
  WHERE id = ANY (p_vouchers) AND restaurant_id = p_restaurant_id;

  SELECT coalesce(array_agg(lower(s.email)), '{}') INTO v_emails
  FROM public.event_signups s WHERE s.id = ANY (p_signups) AND s.restaurant_id = p_restaurant_id AND s.email IS NOT NULL;

  -- A new token: the private link stops working.
  UPDATE public.event_signups SET
    name = 'Erased guest', email = NULL, phone = NULL, note = NULL, guest_id = NULL, access_token = DEFAULT, erased_at = now()
  WHERE id = ANY (p_signups) AND restaurant_id = p_restaurant_id;

  UPDATE public.vouchers SET redeemed_by_guest_id = NULL WHERE redeemed_by_guest_id = ANY (p_guests) AND restaurant_id = p_restaurant_id;
  DELETE FROM public.waitlist WHERE guest_id = ANY (p_guests) AND restaurant_id = p_restaurant_id;
  DELETE FROM public.guest_book WHERE id = p_entry AND restaurant_id = p_restaurant_id;

  -- The shared contact details and the login go only when no other restaurant needs them.
  SELECT coalesce(array_agg(g.id), '{}') INTO v_unused
  FROM public.guests g
  WHERE g.id = ANY (p_guests)
    AND NOT EXISTS (SELECT 1 FROM public.bookings b WHERE b.guest_id = g.id)
    AND NOT EXISTS (SELECT 1 FROM public.event_signups s WHERE s.guest_id = g.id)
    AND NOT EXISTS (SELECT 1 FROM public.vouchers v WHERE v.redeemed_by_guest_id = g.id)
    AND NOT EXISTS (SELECT 1 FROM public.waitlist w WHERE w.guest_id = g.id);
  SELECT coalesce(array_agg(l.id), '{}') INTO v_logins
  FROM public.guests g CROSS JOIN LATERAL (VALUES (g.auth_user_id), (g.auth_id)) l (id)
  WHERE g.id = ANY (v_unused) AND l.id IS NOT NULL;

  DELETE FROM public.guests WHERE id = ANY (v_unused);
  -- Never someone who works at a restaurant: deleting their login would delete their profile.
  DELETE FROM auth.users u
  WHERE (
      u.id = ANY (v_logins)
      -- Signing up for an event makes a login without a guests row; it is found by its email.
      OR (lower(u.email) = ANY (v_emails) AND NOT EXISTS (SELECT 1 FROM public.event_signups s WHERE lower(s.email) = lower(u.email)))
    )
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.guests g WHERE g.auth_user_id = u.id OR g.auth_id = u.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_book_data() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH me AS (
    SELECT p.restaurant_id, (now() AT TIME ZONE 'Europe/Ljubljana')::date AS today FROM public.profiles p WHERE p.id = auth.uid()
  ),
  contacts AS (
    SELECT g.id, 'booking' AS source, concat_ws(' ', g.first_name, g.last_name) AS name, g.email, g.phone, g.locale AS language,
      g.allergens, g.loyalty_tier, v.*, NULL::uuid[] AS records
    FROM (
      SELECT b.guest_id, sum(b.spend_amount) AS spend,
        count(*) FILTER (WHERE b.is_visit) AS visits,
        max(b.booking_date) FILTER (WHERE b.is_visit) AS last_visit,
        min(b.start_time) FILTER (WHERE b.status IN ('requested', 'awaiting_payment', 'confirmed') AND b.booking_date >= me.today) AS next_visit,
        coalesce(bool_or(b.booking_date = me.today AND b.status IN ('requested', 'awaiting_payment', 'confirmed', 'seated')), false) AS today,
        count(*) FILTER (WHERE b.status = 'no_show') AS no_shows
      FROM me
      CROSS JOIN LATERAL (
        SELECT x.*,
          -- THE RULE FOR A VISIT (client, 7 Dec 2026): seated, or confirmed and the day is over,
          -- because staff don't always mark it. Not: no-shows, cancelled, declined and unconfirmed.
          (x.status = 'seated' AND x.booking_date <= me.today) OR (x.status = 'confirmed' AND x.booking_date < me.today) AS is_visit
        FROM public.bookings x
        WHERE x.restaurant_id = me.restaurant_id AND x.guest_id IS NOT NULL
      ) b
      GROUP BY b.guest_id
    ) v
    JOIN public.guests g ON g.id = v.guest_id
    UNION ALL
    SELECT (array_agg(x.id ORDER BY x.created_at DESC))[1], x.source, (array_agg(x.name ORDER BY x.created_at DESC))[1], x.email, (array_agg(x.phone ORDER BY x.created_at DESC))[1],
      (array_agg(x.language ORDER BY x.created_at DESC))[1], NULL, NULL, NULL, NULL, 0, NULL, NULL, false, 0, array_agg(x.id)
    FROM (
      SELECT v.id, 'voucher' AS source, v.buyer_name AS name, lower(trim(v.buyer_email)) AS email, v.buyer_phone AS phone, v.language, v.created_at
      FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id AND v.erased_at IS NULL
      UNION ALL
      SELECT s.id, 'signup', s.name, lower(trim(s.email)), s.phone, s.language, s.created_at
      FROM me JOIN public.event_signups s ON s.restaurant_id = me.restaurant_id AND s.erased_at IS NULL
    ) x
    -- One row per person where that is certain; the app joins the rest.
    GROUP BY x.source, x.email, public.phone_key(x.phone), lower(trim(x.name))
  )
  SELECT jsonb_build_object(
    'book', coalesce((SELECT jsonb_agg(to_jsonb(gb) - 'restaurant_id' ORDER BY gb.created_at, gb.id) FROM me JOIN public.guest_book gb ON gb.restaurant_id = me.restaurant_id), '[]'),
    'contacts', coalesce((SELECT jsonb_agg(to_jsonb(c) - 'guest_id' ORDER BY c.source, c.id) FROM contacts c), '[]')
  )
$$;

-- As before, plus the name of the package.
CREATE OR REPLACE FUNCTION public.guest_export(p_entry uuid, p_guests uuid[], p_vouchers uuid[], p_signups uuid[]) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH me AS (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()),
  own_bookings AS (SELECT b.* FROM me JOIN public.bookings b ON b.restaurant_id = me.restaurant_id WHERE b.guest_id = ANY (p_guests))
  SELECT jsonb_strip_nulls(jsonb_build_object(
    'guest_book', (SELECT to_jsonb(gb) - '{id,restaurant_id}'::text[] FROM me JOIN public.guest_book gb ON gb.restaurant_id = me.restaurant_id WHERE gb.id = p_entry),
    'contact_details', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'first_name', g.first_name, 'last_name', g.last_name, 'email', g.email, 'phone', g.phone, 'language', g.locale, 'allergens', g.allergens,
        'company', g.company, 'company_position', g.company_position, 'company_tax_id', g.company_tax_id,
        'marketing_consent', g.marketing_consent, 'created_at', g.created_at) ORDER BY g.created_at)
      FROM public.guests g WHERE g.id IN (SELECT guest_id FROM own_bookings)), '[]'),
    'bookings', coalesce((
      SELECT jsonb_agg(to_jsonb(b) - '{id,restaurant_id,service_area_id,guest_id,voucher_id,access_token,package_id,expiry_handled_at}'::text[] || jsonb_build_object('area', a.name, 'package', p.name) ORDER BY b.start_time)
      FROM own_bookings b LEFT JOIN public.service_areas a ON a.id = b.service_area_id LEFT JOIN public.events p ON p.id = b.package_id), '[]'),
    'vouchers', coalesce((
      SELECT jsonb_agg(to_jsonb(v) - '{id,restaurant_id,redeemed_by_guest_id}'::text[] ORDER BY v.created_at)
      FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id WHERE v.id = ANY (p_vouchers)), '[]'),
    'event_signups', coalesce((
      SELECT jsonb_agg(to_jsonb(s) - '{id,restaurant_id,event_id,guest_id,access_token,expiry_handled_at}'::text[] || jsonb_build_object('event', e.name, 'event_date', e.date) ORDER BY s.created_at)
      FROM me JOIN public.event_signups s ON s.restaurant_id = me.restaurant_id JOIN public.events e ON e.id = s.event_id WHERE s.id = ANY (p_signups)), '[]'),
    'messages_sent', coalesce((
      SELECT jsonb_agg(jsonb_build_object('type', m.type, 'recipient', m.recipient, 'language', m.language, 'status', m.status, 'created_at', m.created_at, 'sent_at', m.sent_at) ORDER BY m.created_at)
      FROM me JOIN public.messages m ON m.restaurant_id = me.restaurant_id
      WHERE m.audience = 'guest' AND (m.booking_id IN (SELECT id FROM own_bookings) OR m.voucher_id = ANY (p_vouchers) OR m.signup_id = ANY (p_signups))), '[]')
  ))
$$;

-- As before; a package that was booked stays a package.
CREATE OR REPLACE FUNCTION public.check_event_capacity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.capacity < (
    SELECT sum(s.places) FROM public.event_signups s WHERE s.event_id = NEW.id AND s.state IN ('held', 'confirmed')
  ) THEN
    RAISE EXCEPTION 'capacity_below_taken';
  END IF;

  IF (NEW.kind <> OLD.kind OR (NEW.price_mode = 'free') <> (OLD.price_mode = 'free'))
    AND EXISTS (SELECT 1 FROM public.event_signups s WHERE s.event_id = NEW.id AND s.state IN ('held', 'confirmed', 'waiting')) THEN
    RAISE EXCEPTION 'event_has_signups';
  END IF;
  IF NEW.kind <> OLD.kind AND EXISTS (SELECT 1 FROM public.bookings b WHERE b.package_id = NEW.id) THEN
    RAISE EXCEPTION 'event_has_signups';
  END IF;
  RETURN NEW;
END;
$$;

-- The payment didn't arrive: table and package are free again. The reason is NOT_PAID in src/lib/bookings.ts.
CREATE FUNCTION public.expire_unpaid_bookings() RETURNS void
LANGUAGE sql SET search_path = ''
AS $$
  UPDATE public.bookings SET status = 'cancelled', cancellation_reason = 'Not paid in time', updated_at = now()
  WHERE status = 'awaiting_payment' AND payment_due_at <= now()
$$;
REVOKE ALL ON FUNCTION public.expire_unpaid_bookings() FROM PUBLIC, anon, authenticated, service_role;

-- Every 5 minutes, like expire-unpaid-signups; the live site sends the emails. The address changes with the domain.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    PERFORM cron.schedule('expire-unpaid-bookings', '*/5 * * * *', $job$
      SELECT public.expire_unpaid_bookings();
      SELECT net.http_post(url := 'https://mise-en-place-ashen.vercel.app/api/jobs/unpaid-bookings')
      WHERE EXISTS (SELECT 1 FROM public.bookings WHERE status = 'cancelled' AND cancellation_reason = 'Not paid in time' AND expiry_handled_at IS NULL);
    $job$);
  END IF;
END;
$$;
