-- #61, part 2: Download data, Erase guest, and old notes that clear themselves.

-- Set when the guest behind a record was erased. The record keeps its number, date and amount and shows "Erased guest".
ALTER TABLE public.bookings ADD COLUMN erased_at timestamptz;
ALTER TABLE public.vouchers ADD COLUMN erased_at timestamptz;
ALTER TABLE public.event_signups ADD COLUMN erased_at timestamptz;

-- Erases one person at one restaurant, all or nothing. Who that is (which records) is decided by joinPeople() in the app.
-- p_guests are ids of public.guests, which other restaurants may use too: their data stays as it is.
-- SECURITY DEFINER, because only the owner may delete logins.
CREATE FUNCTION public.erase_guest(p_restaurant_id uuid, p_entry uuid, p_guests uuid[], p_vouchers uuid[], p_signups uuid[]) RETURNS void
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

  -- #62 changes the statuses.
  IF EXISTS (
    SELECT 1 FROM public.bookings b
    WHERE b.guest_id = ANY (p_guests) AND b.restaurant_id = p_restaurant_id
      AND b.booking_date >= v_today AND b.status IN ('pending', 'confirmed', 'seated')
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
    guest_id = NULL, notes = NULL, internal_notes = NULL, allergens = NULL, guest_message = NULL, marks = '{}', company_name = NULL,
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

-- Only the server, after checking the manager and what they typed.
REVOKE ALL ON FUNCTION public.erase_guest(uuid, uuid, uuid[], uuid[], uuid[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.erase_guest(uuid, uuid, uuid[], uuid[], uuid[]) TO service_role;

-- Everything the manager's restaurant holds about one person, for Download data. Runs with the caller's rights, so RLS
-- applies. Without our own ids and the key of the private link. Of the shared contact details only what the guest gave:
-- the old staff columns may come from another restaurant (dropped in #98).
CREATE FUNCTION public.guest_export(p_entry uuid, p_guests uuid[], p_vouchers uuid[], p_signups uuid[]) RETURNS jsonb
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
      SELECT jsonb_agg(to_jsonb(b) - '{id,restaurant_id,service_area_id,guest_id,voucher_id}'::text[] || jsonb_build_object('area', a.name) ORDER BY b.start_time)
      FROM own_bookings b LEFT JOIN public.service_areas a ON a.id = b.service_area_id), '[]'),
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

REVOKE ALL ON FUNCTION public.guest_export(uuid, uuid[], uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guest_export(uuid, uuid[], uuid[], uuid[]) TO authenticated;

-- Notes and allergies on bookings and signups are for that visit: 30 days later they are cleared. The guest book is kept.
CREATE FUNCTION public.clear_old_guest_notes() RETURNS void
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_until date := (now() AT TIME ZONE 'Europe/Ljubljana')::date - 30;
BEGIN
  UPDATE public.bookings SET notes = NULL, internal_notes = NULL, guest_message = NULL, allergens = NULL
  WHERE booking_date <= v_until AND (notes IS NOT NULL OR internal_notes IS NOT NULL OR guest_message IS NOT NULL OR allergens IS NOT NULL);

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

-- Every night (the time is UTC). The test database has no pg_cron.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    PERFORM cron.schedule('clear-old-guest-notes', '15 2 * * *', 'SELECT public.clear_old_guest_notes()');
  END IF;
END;
$$;

-- As before, without erased vouchers and signups: they would all become one person called "Erased guest".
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
        min(b.start_time) FILTER (WHERE b.status IN ('pending', 'confirmed') AND b.booking_date >= me.today) AS next_visit,
        coalesce(bool_or(b.booking_date = me.today AND b.status NOT IN ('cancelled', 'no_show')), false) AS today,
        count(*) FILTER (WHERE b.status = 'no_show') AS no_shows
      FROM me
      CROSS JOIN LATERAL (
        SELECT x.*,
          -- THE RULE FOR A VISIT (client, 7 Dec 2026): seated (completed = seated and left), or confirmed and the day is over,
          -- because staff don't always mark it. Not: no-shows, cancelled and unconfirmed. #62 changes the statuses.
          (x.status IN ('seated', 'completed') AND x.booking_date <= me.today) OR (x.status = 'confirmed' AND x.booking_date < me.today) AS is_visit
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

-- As before; a booking of an erased guest says so instead of "Walk-in".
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
      (i.q ~ '^#?\d+$' AND ltrim(i.q, '#0') = b.booking_number::text) AS by_number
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
      CASE WHEN b.erased_at IS NULL THEN concat_ws(' ', b.first_name, b.last_name) ELSE 'Erased guest' END, NULL, b.booking_number::text,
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
