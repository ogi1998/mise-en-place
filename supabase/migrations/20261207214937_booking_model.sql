-- #62, part 1: the booking model of the M&P spec. New statuses, numbers like R-2026-0007, the table as a note and the
-- area as a wish. The guest limit is part 2; until then online booking still looks for a free table in booking_tables.

ALTER TABLE public.bookings
  DROP CONSTRAINT bookings_status_check,
  -- Where Undo goes back to; only the trigger below writes it.
  ADD COLUMN previous_status text CHECK (previous_status IN ('requested', 'confirmed', 'seated')),
  -- Free text, never checked against the tables; two bookings may have the same.
  ADD COLUMN table_note text CHECK (length(trim(table_note)) > 0 AND length(table_note) <= 24),
  -- NULL = no preference
  ADD COLUMN area_wish text CHECK (area_wish IN ('inside', 'terrace'));

-- ─── Existing bookings ───────────────────────────────────────────────────────

UPDATE public.bookings SET status = CASE status WHEN 'pending' THEN 'requested' ELSE 'seated' END WHERE status IN ('pending', 'completed');

UPDATE public.bookings b SET table_note = t.names
FROM (
  SELECT bt.booking_id, left(string_agg(trim(t.name), ', ' ORDER BY t.sort_order, t.name), 24) AS names
  FROM public.booking_tables bt JOIN public.tables t ON t.id = bt.table_id
  WHERE trim(t.name) <> ''
  GROUP BY bt.booking_id
) t
WHERE t.booking_id = b.id;

-- Every area was saved as indoor, terraces too. From now on it decides the wish of an online booking.
UPDATE public.service_areas SET is_indoor = false WHERE name ~* '^\s*(teras|terrace)';
UPDATE public.bookings b SET area_wish = CASE WHEN a.is_indoor THEN 'inside' ELSE 'terrace' END
FROM public.service_areas a
WHERE a.id = b.service_area_id AND b.source = 'online';

-- Numbers: in the order the bookings were made, in the year they were made.
ALTER TABLE public.bookings ALTER COLUMN booking_number DROP DEFAULT;
DROP SEQUENCE public.bookings_booking_number_seq;
ALTER TABLE public.bookings ALTER COLUMN booking_number TYPE text USING booking_number::text;
DO $$
DECLARE
  v_booking record;
BEGIN
  FOR v_booking IN SELECT id, restaurant_id, created_at FROM public.bookings ORDER BY created_at, booking_number::integer LOOP
    UPDATE public.bookings SET booking_number = public.take_number(v_booking.restaurant_id, 'booking', v_booking.created_at) WHERE id = v_booking.id;
  END LOOP;
END;
$$;

-- ─── Rules ───────────────────────────────────────────────────────────────────

ALTER TABLE public.bookings
  ALTER COLUMN status SET DEFAULT 'requested',
  -- The trigger fills it, whatever is sent.
  ALTER COLUMN booking_number SET DEFAULT '',
  ADD CONSTRAINT bookings_status_check CHECK (status IN ('requested', 'confirmed', 'seated', 'no_show', 'cancelled', 'declined')),
  ADD CONSTRAINT bookings_length_check CHECK (end_time - start_time BETWEEN interval '30 minutes' AND interval '8 hours'),
  -- Starts and ends on its own day, so it never goes past 23:59.
  ADD CONSTRAINT bookings_day_check CHECK (
    (start_time AT TIME ZONE 'Europe/Ljubljana')::date = booking_date AND (end_time AT TIME ZONE 'Europe/Ljubljana')::date = booking_date
  );

-- Gives the number and guards the statuses. bookingActions() in the app has the same rules; change both together.
-- SECURITY DEFINER, because only the owner may take numbers.
CREATE FUNCTION public.guard_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.booking_number := public.take_number(NEW.restaurant_id, 'booking');
    NEW.previous_status := NULL;
    IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
    RETURN NEW;
  END IF;

  NEW.booking_number := OLD.booking_number;
  NEW.previous_status := OLD.previous_status;

  -- Only bookings that hold a place can be moved.
  IF (NEW.booking_date, NEW.start_time, NEW.end_time) IS DISTINCT FROM (OLD.booking_date, OLD.start_time, OLD.end_time)
    AND OLD.status NOT IN ('requested', 'confirmed', 'seated') THEN
    RAISE EXCEPTION 'booking_not_movable';
  END IF;

  IF NEW.status = OLD.status THEN RETURN NEW; END IF;

  IF OLD.status IN ('no_show', 'cancelled') THEN
    -- Undo: back to exactly the status before, until the end of the booking's day.
    IF NEW.status IS DISTINCT FROM OLD.previous_status OR OLD.booking_date < (now() AT TIME ZONE 'Europe/Ljubljana')::date THEN
      RAISE EXCEPTION 'booking_status_not_allowed';
    END IF;
    NEW.previous_status := NULL;
    NEW.cancelled_at := NULL;
    NEW.cancellation_reason := NULL;
  ELSIF (OLD.status = 'requested' AND NEW.status IN ('confirmed', 'declined', 'seated', 'no_show', 'cancelled'))
    OR (OLD.status = 'confirmed' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
    OR (OLD.status = 'seated' AND NEW.status = 'cancelled') THEN
    IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
    IF NEW.status = 'cancelled' THEN NEW.cancelled_at := now(); END IF;
    IF NEW.status IN ('no_show', 'cancelled') THEN NEW.previous_status := OLD.status; END IF;
  ELSE
    RAISE EXCEPTION 'booking_status_not_allowed';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.guard_booking() FROM PUBLIC, anon, authenticated, service_role;

CREATE TRIGGER guard_booking BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.guard_booking();

-- Staff change bookings only through the server, which checks the manager. They still read them directly.
REVOKE ALL ON TABLE public.bookings, public.booking_tables FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.bookings, public.booking_tables TO authenticated;

-- ─── Functions that know the statuses and the number ─────────────────────────

-- As before, with the new statuses and the table note, which is free text.
CREATE OR REPLACE FUNCTION public.erase_guest(p_restaurant_id uuid, p_entry uuid, p_guests uuid[], p_vouchers uuid[], p_signups uuid[]) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_bookings uuid[];
  v_unused uuid[];
  v_logins uuid[];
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
      AND b.booking_date >= v_today AND b.status IN ('requested', 'confirmed', 'seated')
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
  WHERE u.id = ANY (v_logins)
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.guests g WHERE g.auth_user_id = u.id OR g.auth_id = u.id);
END;
$$;

-- As before, with the new statuses.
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
        min(b.start_time) FILTER (WHERE b.status IN ('requested', 'confirmed') AND b.booking_date >= me.today) AS next_visit,
        coalesce(bool_or(b.booking_date = me.today AND b.status IN ('requested', 'confirmed', 'seated')), false) AS today,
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

-- 'r-2026-0007' and '2026-0007' find R-2026-0007; so does its last part alone, '7', '0007' or '#7', but never 17. The year
-- alone finds nothing, or it would find every booking.
CREATE FUNCTION public.is_booking_number(word text, number text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT coalesce(
    regexp_replace(word, '^#?(r-)?', 'r-') = lower(number)
    OR (word ~ '^#?\d+$' AND ltrim(word, '#0') = ltrim(split_part(number, '-', 3), '0')), false)
$$;

DROP FUNCTION public.search_matches(text, text, text, integer);
-- As before, with the new numbers.
CREATE FUNCTION public.search_matches(query text, haystack text, phone text, number text DEFAULT NULL) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT
    NOT EXISTS (
      SELECT 1
      FROM unnest(string_to_array(query, ' ')) AS word
      WHERE NOT (
        position(word IN haystack) > 0
        OR public.is_booking_number(word, number)
        OR (word ~ '^[+\d()/.-]+$' AND length(regexp_replace(word, '\D', '', 'g')) >= 3
            AND position(regexp_replace(regexp_replace(word, '\D', '', 'g'), '^00', '') IN phone) > 0)
      )
    )
    OR (query ~ '^[+\d ()/.-]+$' AND length(regexp_replace(query, '\D', '', 'g')) >= 5
        AND position(regexp_replace(regexp_replace(query, '\D', '', 'g'), '^00', '') IN phone) > 0)
$$;

-- As before, with the new numbers.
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
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', v.code, v.buyer_name, v.recipient_name, v.buyer_email)), public.search_phone(v.buyer_phone))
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
      CASE WHEN v.status = 'active' AND v.expires_at < now() THEN 'expired' ELSE v.status END
    FROM vouchers_found v
  )
  SELECT r.kind, r.rank::integer, r.id, r.title, r.detail, r.number, r.email, r.phone, r.on_date, r.starts_at, r.party_size::integer, r.status
  FROM ranked r
  WHERE r.rank <= 5
  ORDER BY r.kind, r.rank
$$;

REVOKE ALL ON FUNCTION public.is_booking_number(text, text), public.search_matches(text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_booking_number(text, text), public.search_matches(text, text, text, text) TO authenticated;
