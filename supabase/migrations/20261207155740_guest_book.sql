-- #60: the guest book. One per restaurant, unlike public.guests, which holds the contact details of people who booked a
-- table and is shared by all restaurants. What staff write about a guest belongs here and only here.
CREATE TABLE public.guest_book (
  id             uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id  uuid        NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  name           text        NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 150),
  email          text        CHECK (email = lower(trim(email)) AND length(email) BETWEEN 1 AND 254),
  phone          text        CHECK (length(phone) BETWEEN 1 AND 40),
  country        text        CHECK (length(country) BETWEEN 1 AND 60),
  language       text        CHECK (language IN ('sl', 'en', 'it', 'de')),
  -- Only what staff choose; Arriving today and Returning are computed.
  tags           text[]      NOT NULL DEFAULT '{}' CHECK (tags <@ ARRAY['vip', 'allergy', 'business', 'local']),
  notes          text        CHECK (length(notes) <= 5000),
  allergies      text        CHECK (length(allergies) <= 1000),
  -- For the profile (#61)
  diet           text        CHECK (length(diet) <= 1000),
  favourite_dish text        CHECK (length(favourite_dish) <= 2000),
  favourite_wine text        CHECK (length(favourite_wine) <= 2000),
  seating        text        CHECK (length(seating) <= 1000),
  birthday       date,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, email)
);

ALTER TABLE public.guest_book ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guest_book FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guest_book TO authenticated, service_role;

CREATE POLICY guest_book_manager_all ON public.guest_book
  FOR ALL TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()))
  WITH CHECK (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- What staff already wrote moves into the book of every restaurant the guest booked at. The old columns stay until #98.
INSERT INTO public.guest_book (restaurant_id, name, email, phone, language, notes, diet, favourite_dish, favourite_wine, seating, birthday, created_at)
SELECT DISTINCT ON (b.restaurant_id, coalesce(g.email, g.id::text))
  b.restaurant_id, left(coalesce(nullif(trim(concat_ws(' ', g.first_name, g.last_name)), ''), g.email, g.phone), 150), g.email, g.phone, g.language,
  g.notes, g.diet, g.dish, g.wine, g.seating, g.birthday, g.created_at
FROM public.bookings b
JOIN (
  SELECT id, first_name, last_name, birthday, created_at,
    left(nullif(lower(trim(email)), ''), 254) AS email,
    left(nullif(trim(phone), ''), 40) AS phone,
    CASE WHEN locale IN ('sl', 'en', 'it', 'de') THEN locale END AS language,
    left(nullif(trim(internal_notes), ''), 5000) AS notes,
    left(nullif(trim(dietary_type), ''), 1000) AS diet,
    left(nullif(trim(favourite_food ->> 'notes'), ''), 2000) AS dish,
    left(nullif(trim(favourite_wine ->> 'notes'), ''), 2000) AS wine,
    left(nullif(trim(seating_preference), ''), 1000) AS seating
  FROM public.guests
) g ON g.id = b.guest_id
WHERE coalesce(g.notes, g.diet, g.dish, g.wine, g.seating, g.birthday::text) IS NOT NULL
  AND coalesce(nullif(trim(concat_ws(' ', g.first_name, g.last_name)), ''), g.email, g.phone) IS NOT NULL
ORDER BY b.restaurant_id, coalesce(g.email, g.id::text), g.created_at DESC;

-- The last 8 digits, so +386 41 123 456 and 041 123 456 are the same phone. phoneKey() in the app does the same.
CREATE FUNCTION public.phone_key(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT CASE WHEN length(d) >= 6 THEN right(d, 8) END FROM (SELECT regexp_replace(coalesce(value, ''), '\D', '', 'g') AS d) digits
$$;

-- Everything the guest list is made of, for the manager's restaurant: the book, and everyone who booked a table, ordered a
-- voucher or signed up for an event. The app joins them into people (services/manager/guests/people.ts). One json value,
-- because the API cuts off lists after 1000 rows. Runs with the caller's rights, so RLS applies.
CREATE FUNCTION public.guest_book_data() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH me AS (
    SELECT p.restaurant_id, (now() AT TIME ZONE 'Europe/Ljubljana')::date AS today FROM public.profiles p WHERE p.id = auth.uid()
  ),
  contacts AS (
    SELECT g.id, 'booking' AS source, concat_ws(' ', g.first_name, g.last_name) AS name, g.email, g.phone, g.locale AS language,
      g.allergens, g.loyalty_tier, v.*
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
      (array_agg(x.language ORDER BY x.created_at DESC))[1], NULL, NULL, NULL, NULL, 0, NULL, NULL, false, 0
    FROM (
      SELECT v.id, 'voucher' AS source, v.buyer_name AS name, lower(trim(v.buyer_email)) AS email, v.buyer_phone AS phone, v.language, v.created_at
      FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id
      UNION ALL
      SELECT s.id, 'signup', s.name, lower(trim(s.email)), s.phone, s.language, s.created_at
      FROM me JOIN public.event_signups s ON s.restaurant_id = me.restaurant_id
    ) x
    -- One row per person where that is certain; the app joins the rest.
    GROUP BY x.source, x.email, public.phone_key(x.phone), lower(trim(x.name))
  )
  SELECT jsonb_build_object(
    'book', coalesce((SELECT jsonb_agg(to_jsonb(gb) - 'restaurant_id' ORDER BY gb.created_at, gb.id) FROM me JOIN public.guest_book gb ON gb.restaurant_id = me.restaurant_id), '[]'),
    'contacts', coalesce((SELECT jsonb_agg(to_jsonb(c) - 'guest_id' ORDER BY c.source, c.id) FROM contacts c), '[]')
  )
$$;

-- Search (#49) also finds the guest book.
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
    SELECT gb.id, gb.name, gb.email, gb.phone, gb.restaurant_id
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
        WHERE b.restaurant_id = gb.restaurant_id AND (lower(trim(g.email)) = gb.email OR public.phone_key(g.phone) = public.phone_key(gb.phone))
      ) AS last_visit
      FROM book_found gb
      UNION ALL
      SELECT c.*
      FROM contacts_found c
      WHERE NOT EXISTS (
        SELECT 1 FROM book_found gb WHERE gb.email = lower(trim(c.email)) OR public.phone_key(gb.phone) = public.phone_key(c.phone)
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
      concat_ws(' ', b.first_name, b.last_name), NULL, b.booking_number::text,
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

REVOKE ALL ON FUNCTION public.phone_key(text), public.guest_book_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.phone_key(text), public.guest_book_data() TO authenticated;
