-- #49: one search for the staff app: guests, bookings from 30 days ago on, events and vouchers.

-- 'Črnič' → 'crnic', so accents and capitals don't matter.
CREATE FUNCTION public.search_fold(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT replace(
    translate(lower(regexp_replace(normalize(coalesce(value, ''), NFD), '[̀-ͯ]', '', 'g')), 'đĐłŁøØ', 'ddlloo'),
    'ß', 'ss')
$$;

-- Digits of a phone number, the way people write it abroad and at home: '+386 41 123 456' and '041/123-456' both
-- become '38641123456 041123456'. A number that starts with one 0 is taken as Slovenian.
CREATE FUNCTION public.search_phone(value text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT CASE
    WHEN d ~ '^386' THEN d || ' 0' || substr(d, 4)
    WHEN d ~ '^0'   THEN '386' || substr(d, 2) || ' ' || d
    ELSE d
  END
  FROM (SELECT regexp_replace(regexp_replace(coalesce(value, ''), '\D', '', 'g'), '^00', '') AS d) digits
$$;

-- Does a record match? Every word must be found somewhere (so 'novak ana' finds Ana Novak), or the whole query is
-- a phone number. Booking numbers must match exactly: '35' and '#0035' find 35, not 135.
CREATE FUNCTION public.search_matches(query text, haystack text, phone text, number integer DEFAULT NULL) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT
    NOT EXISTS (
      SELECT 1
      FROM unnest(string_to_array(query, ' ')) AS word
      WHERE NOT (
        position(word IN haystack) > 0
        OR (number IS NOT NULL AND word ~ '^#?\d+$' AND ltrim(word, '#0') = number::text)
        OR (word ~ '^[+\d()/.-]+$' AND length(regexp_replace(word, '\D', '', 'g')) >= 3
            AND position(regexp_replace(regexp_replace(word, '\D', '', 'g'), '^00', '') IN phone) > 0)
      )
    )
    OR (query ~ '^[+\d ()/.-]+$' AND length(regexp_replace(query, '\D', '', 'g')) >= 5
        AND position(regexp_replace(regexp_replace(query, '\D', '', 'g'), '^00', '') IN phone) > 0)
$$;

-- Up to 5 results of each kind, best first (rank). Runs with the caller's rights, so RLS applies, and also filters by
-- the manager's restaurant itself: guests who signed in to book have no profile and find nothing.
CREATE FUNCTION public.search_restaurant(query text)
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
  guests_found AS (
    SELECT g.*, visits.last_visit,
      position(' ' || split_part(i.q, ' ', 1) IN ' ' || public.search_fold(g.first_name || ' ' || g.last_name)) > 0 AS by_name
    FROM input i
    CROSS JOIN public.guests g
    CROSS JOIN LATERAL (
      SELECT max(b.booking_date) AS last_visit FROM public.bookings b WHERE b.guest_id = g.id AND b.restaurant_id = i.restaurant_id
    ) visits
    WHERE visits.last_visit IS NOT NULL
      AND public.search_matches(i.q, public.search_fold(concat_ws(' ', g.first_name, g.last_name, g.email)), public.search_phone(g.phone))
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
  vouchers_found AS (
    SELECT v.*
    FROM input i
    JOIN public.vouchers v ON v.restaurant_id = i.restaurant_id
    WHERE public.search_matches(i.q, public.search_fold(concat_ws(' ', v.code, v.buyer_name, v.recipient_name, v.buyer_email)), public.search_phone(v.buyer_phone))
  ),
  ranked AS (
    SELECT 'guest' AS kind, row_number() OVER (ORDER BY g.by_name DESC, g.last_visit DESC, g.id) AS rank, g.id,
      concat_ws(' ', g.first_name, g.last_name) AS title, NULL::text AS detail, NULL::text AS number,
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
      e.name, NULL, NULL, NULL, NULL, e.date, NULL, NULL, NULL
    FROM events_found e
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

REVOKE ALL ON FUNCTION public.search_fold(text), public.search_phone(text), public.search_matches(text, text, text, integer), public.search_restaurant(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_fold(text), public.search_phone(text), public.search_matches(text, text, text, integer), public.search_restaurant(text) TO authenticated;
