-- #69, part 1: voucher numbers, statuses and validity.

ALTER TABLE public.vouchers
  -- PR-2026-12, taken when an order is placed.
  ADD COLUMN order_number   text,
  -- DM-2026-11, taken when it is paid; gifts from the house get a letter: DM-2026-11A.
  ADD COLUMN voucher_number text,
  ADD COLUMN is_gift        boolean NOT NULL DEFAULT false,
  ADD COLUMN paid_on        date,
  ADD COLUMN voided_at      timestamptz,
  ADD COLUMN void_reason    text CHECK (length(void_reason) <= 500);

-- Vouchers from before keep their number. "Expired" goes away: the date is only a guide (client, 14 Nov 2026).
UPDATE public.vouchers SET
  order_number = code,
  voucher_number = CASE WHEN status <> 'pending' THEN code END,
  paid_on = CASE WHEN status <> 'pending' THEN (coalesce(issued_at, created_at) AT TIME ZONE 'Europe/Ljubljana')::date END,
  status = CASE status WHEN 'pending' THEN 'awaiting_payment' WHEN 'redeemed' THEN 'redeemed' ELSE 'paid' END;

-- The number people use for it: the voucher's, until then the order's.
ALTER TABLE public.vouchers DROP COLUMN code;
ALTER TABLE public.vouchers
  ADD COLUMN code text GENERATED ALWAYS AS (coalesce(voucher_number, order_number)) STORED,
  ALTER COLUMN status SET DEFAULT 'awaiting_payment',
  ADD CONSTRAINT vouchers_status_check CHECK (status IN ('awaiting_payment', 'paid', 'gift', 'redeemed', 'void')),
  ADD CONSTRAINT vouchers_order_number_key UNIQUE (restaurant_id, order_number),
  ADD CONSTRAINT vouchers_voucher_number_key UNIQUE (restaurant_id, voucher_number),
  -- Unpaid orders never have a voucher number; a void one may have been paid or not.
  ADD CONSTRAINT vouchers_number_check CHECK (
    CASE status WHEN 'awaiting_payment' THEN voucher_number IS NULL WHEN 'void' THEN true ELSE voucher_number IS NOT NULL END
    AND (order_number IS NOT NULL OR voucher_number IS NOT NULL)
  );

-- The last voucher number plus a letter. Letters are counted like numbers, so a deleted gift's is never used again.
CREATE FUNCTION public.take_gift_number(p_restaurant_id uuid) RETURNS text
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_last public.number_series;
  v_letter integer;
BEGIN
  -- Locked: nobody takes the next voucher number meanwhile.
  SELECT * INTO v_last FROM public.number_series s
  WHERE s.restaurant_id = p_restaurant_id AND s.series = 'voucher' AND s.last_number > 0
  ORDER BY s.year DESC LIMIT 1
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'voucher_no_number_yet'; END IF;

  INSERT INTO public.number_series AS s (restaurant_id, series, year, last_number)
  VALUES (p_restaurant_id, 'gift_' || v_last.last_number, v_last.year, 1)
  ON CONFLICT (restaurant_id, series, year) DO UPDATE SET last_number = s.last_number + 1
  RETURNING s.last_number INTO v_letter;
  IF v_letter > 26 THEN RAISE EXCEPTION 'voucher_no_letter_left'; END IF;

  RETURN 'DM-' || v_last.year || '-' || lpad(v_last.last_number::text, greatest(2, length(v_last.last_number::text)), '0') || chr(64 + v_letter);
END;
$$;
REVOKE ALL ON FUNCTION public.take_gift_number(uuid) FROM PUBLIC, anon, authenticated, service_role;

-- Numbers, dates and what may follow what. src/lib/vouchers.ts has the same rules for the statuses; change both together.
CREATE FUNCTION public.guard_voucher() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_from date;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('awaiting_payment', 'paid', 'gift') THEN RAISE EXCEPTION 'voucher_status_not_allowed'; END IF;
    NEW.order_number := CASE WHEN NEW.status = 'awaiting_payment' THEN public.take_number(NEW.restaurant_id, 'voucher_order') END;
    NEW.voucher_number := NULL;
    NEW.is_gift := NEW.status = 'gift';
    NEW.issued_at := NULL;
    NEW.expires_at := NULL;
    NEW.redeemed_at := NULL;
    NEW.voided_at := NULL;
    NEW.void_reason := NULL;
  ELSE
    NEW.restaurant_id := OLD.restaurant_id;
    NEW.order_number := OLD.order_number;
    NEW.voucher_number := OLD.voucher_number;
    NEW.is_gift := OLD.is_gift;
    NEW.issued_at := OLD.issued_at;
    NEW.expires_at := OLD.expires_at;
    NEW.redeemed_at := OLD.redeemed_at;
    NEW.voided_at := OLD.voided_at;

    IF OLD.status <> 'awaiting_payment' AND (NEW.type, NEW.amount, NEW.courses, NEW.wines, NEW.wine_guests, NEW.hotel_addon)
      IS DISTINCT FROM (OLD.type, OLD.amount, OLD.courses, OLD.wines, OLD.wine_guests, OLD.hotel_addon) THEN
      RAISE EXCEPTION 'voucher_is_fixed'; -- what was paid for stays
    END IF;

    IF NEW.status = OLD.status THEN
      NEW.paid_on := OLD.paid_on;
    ELSIF OLD.status = 'awaiting_payment' AND NEW.status = 'paid' THEN
      NULL; -- below
    ELSIF OLD.status IN ('paid', 'gift') AND NEW.status = 'redeemed' THEN
      NEW.paid_on := OLD.paid_on;
      NEW.redeemed_at := now();
    ELSIF OLD.status IN ('awaiting_payment', 'paid', 'gift') AND NEW.status = 'void' THEN
      NEW.paid_on := OLD.paid_on;
      NEW.voided_at := now();
    ELSE
      RAISE EXCEPTION 'voucher_status_not_allowed';
    END IF;
  END IF;

  IF NEW.status IN ('paid', 'gift') AND (TG_OP = 'INSERT' OR OLD.status <> NEW.status) THEN
    IF NEW.status = 'paid' THEN
      NEW.paid_on := coalesce(NEW.paid_on, v_today);
      IF NEW.paid_on > v_today THEN RAISE EXCEPTION 'voucher_paid_in_future'; END IF;
      -- The number belongs to the year of the payment: PR-2026-40 paid in January 2027 becomes DM-2027-01.
      NEW.voucher_number := public.take_number(NEW.restaurant_id, 'voucher', (NEW.paid_on + time '12:00') AT TIME ZONE 'Europe/Ljubljana');
      v_from := NEW.paid_on;
    ELSE
      NEW.paid_on := NULL;
      NEW.voucher_number := public.take_gift_number(NEW.restaurant_id);
      v_from := v_today;
    END IF;
    NEW.issued_at := now();
    -- Six calendar months, through the whole last day. A missing day becomes the month's last: 31 August → 28 February.
    NEW.expires_at := ((v_from + interval '6 months')::date + 1)::timestamp AT TIME ZONE 'Europe/Ljubljana' - interval '1 millisecond';
  ELSIF NEW.status = 'awaiting_payment' THEN
    NEW.paid_on := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_voucher() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER guard_voucher BEFORE INSERT OR UPDATE ON public.vouchers FOR EACH ROW EXECUTE FUNCTION public.guard_voucher();

-- The browser only reads vouchers; changes go through our routes with the secret key.
REVOKE ALL ON TABLE public.vouchers FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.vouchers FROM authenticated;

-- As before, with the new statuses, and the reason of a cancelled voucher goes too.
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
  IF EXISTS (SELECT 1 FROM public.vouchers v WHERE v.id = ANY (p_vouchers) AND v.restaurant_id = p_restaurant_id AND v.status = 'awaiting_payment') THEN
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
    buyer_name = 'Erased guest', buyer_email = '', buyer_phone = NULL, recipient_name = NULL, dedication = NULL, delivery_address = NULL, void_reason = NULL,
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

-- As before; finds vouchers by both numbers.
CREATE OR REPLACE FUNCTION public.search_restaurant(query text)
RETURNS TABLE (
  kind text, rank integer, id uuid, title text, detail text, number text,
  email text, phone text, on_date date, starts_at timestamptz, party_size integer, status text
)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH input AS (
    SELECT p.restaurant_id, folded.q, (now() AT TIME ZONE 'Europe/Ljubljana')::date AS today
    FROM public.profiles p,
      (SELECT trim(regexp_replace(public.search_fold(left(query, 100)), '\s+', ' ', 'g')) AS q) folded
    WHERE p.id = auth.uid() AND length(folded.q) >= 2
  ),
  book_found AS (
    SELECT gb.id, gb.name, gb.email, gb.phone, gb.aliases, gb.restaurant_id
    FROM input i
    JOIN public.guest_book gb ON gb.restaurant_id = i.restaurant_id
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', gb.name, gb.email)), public.search_phone(gb.phone))
  ),
  contacts_found AS (
    SELECT g.id, concat_ws(' ', g.first_name, g.last_name) AS name, g.email, g.phone, visits.last_visit
    FROM input i
    CROSS JOIN public.guests g
    CROSS JOIN LATERAL (
      SELECT max(b.booking_date) AS last_visit FROM public.bookings b WHERE b.guest_id = g.id AND b.restaurant_id = i.restaurant_id
    ) visits
    WHERE visits.last_visit IS NOT NULL
      AND public.search_matches(i.q, public.search_fold(concat_ws(' ', g.first_name, g.last_name, g.email)), public.search_phone(g.phone))
  ),
  -- Someone in the guest book who also booked is one person.
  guests_found AS (
    SELECT p.*, position(' ' || split_part(i.q, ' ', 1) IN ' ' || public.search_fold(p.name)) > 0 AS by_name
    FROM input i
    CROSS JOIN (
      SELECT gb.id, gb.name, gb.email, gb.phone, (
        SELECT max(b.booking_date)
        FROM public.bookings b
        JOIN public.guests g ON g.id = b.guest_id
        WHERE b.restaurant_id = gb.restaurant_id
          AND public.is_same_guest(gb.name, gb.email, gb.phone, gb.aliases, concat_ws(' ', g.first_name, g.last_name), g.email, g.phone)
      ) AS last_visit
      FROM book_found gb
      UNION ALL
      SELECT c.*
      FROM contacts_found c
      WHERE NOT EXISTS (
        SELECT 1 FROM book_found gb WHERE public.is_same_guest(gb.name, gb.email, gb.phone, gb.aliases, c.name, c.email, c.phone)
      )
    ) p
  ),
  bookings_found AS (
    SELECT b.*, g.first_name, g.last_name, g.email, g.phone, i.today,
      public.is_booking_number(i.q, b.booking_number) AS by_number
    FROM input i
    JOIN public.bookings b ON b.restaurant_id = i.restaurant_id AND b.booking_date >= i.today - 30
    LEFT JOIN public.guests g ON g.id = b.guest_id
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', g.first_name, g.last_name, g.email)), public.search_phone(g.phone), b.booking_number)
  ),
  events_found AS (
    SELECT e.*, i.today
    FROM input i
    JOIN public.events e ON e.restaurant_id = i.restaurant_id
    WHERE public.search_matches(i.q, public.search_fold(e.name), '')
  ),
  signups_found AS (
    SELECT s.*, e.name AS event_name, e.date, i.today
    FROM input i
    JOIN public.event_signups s ON s.restaurant_id = i.restaurant_id
    JOIN public.events e ON e.id = s.event_id AND e.date >= i.today - 30
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', s.reference, s.name, s.email)), public.search_phone(s.phone))
  ),
  vouchers_found AS (
    SELECT v.*
    FROM input i
    JOIN public.vouchers v ON v.restaurant_id = i.restaurant_id
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', v.order_number, v.voucher_number, v.buyer_name, v.recipient_name, v.buyer_email)), public.search_phone(v.buyer_phone))
  ),
  ranked AS (
    SELECT 'guest' AS kind, row_number() OVER (ORDER BY g.by_name DESC, g.last_visit DESC NULLS LAST, g.id) AS rank, g.id,
      g.name AS title, NULL::text AS detail, NULL::text AS number,
      g.email, g.phone, g.last_visit AS on_date, NULL::timestamptz AS starts_at, NULL::integer AS party_size, NULL::text AS status
    FROM guests_found g
    UNION ALL
    -- Coming bookings first, the next one on top; then past ones, the latest on top.
    SELECT 'booking', row_number() OVER (ORDER BY b.by_number DESC, b.booking_date < b.today, abs(b.booking_date - b.today), b.start_time, b.id), b.id,
      CASE WHEN b.erased_at IS NULL THEN concat_ws(' ', b.first_name, b.last_name) ELSE 'Erased guest' END, NULL, b.booking_number,
      b.email, b.phone, b.booking_date, b.start_time, b.party_size, b.status::text
    FROM bookings_found b
    UNION ALL
    SELECT 'event', row_number() OVER (ORDER BY e.date < e.today, abs(e.date - e.today), e.id), e.id,
      e.name, NULL, NULL, NULL, NULL, e.date, NULL, NULL, nullif(e.status, 'published')
    FROM events_found e
    UNION ALL
    -- The id is the event's: that is the page a signup opens.
    SELECT 'signup', row_number() OVER (ORDER BY s.date < s.today, abs(s.date - s.today), s.created_at, s.id), s.event_id,
      s.name, s.event_name, s.reference, s.email, s.phone, s.date, NULL, s.places, s.state
    FROM signups_found s
    UNION ALL
    SELECT 'voucher', row_number() OVER (ORDER BY v.created_at DESC, v.id), v.id,
      v.buyer_name, v.recipient_name, v.code, v.buyer_email, v.buyer_phone, NULL, NULL, NULL,
      v.status
    FROM vouchers_found v
  )
  SELECT r.kind, r.rank::integer, r.id, r.title, r.detail, r.number, r.email, r.phone, r.on_date, r.starts_at, r.party_size::integer, r.status
  FROM ranked r
  WHERE r.rank <= 5
  ORDER BY r.kind, r.rank
$$;
