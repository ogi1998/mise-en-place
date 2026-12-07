-- #61: the guest profile.

-- Earlier emails (lower case), phones and names of a guest. When staff correct an email, the bookings made with the old one
-- still belong to the same person.
ALTER TABLE public.guest_book ADD COLUMN aliases text[] NOT NULL DEFAULT '{}' CHECK (cardinality(aliases) <= 100);

-- Is someone who booked the same person as an entry in the book? By email, or by phone unless both name and email differ:
-- couples share phones. joinPeople() in the app has the full rule.
CREATE FUNCTION public.is_same_guest(entry_name text, entry_email text, entry_phone text, aliases text[], name text, email text, phone text) RETURNS boolean
LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = ''
AS $$
  SELECT coalesce(lower(trim(email)) = entry_email OR lower(trim(email)) = ANY (aliases), false)
    OR (
      coalesce(
        public.phone_key(phone) = public.phone_key(entry_phone)
        OR EXISTS (SELECT 1 FROM unnest(aliases) a WHERE a !~ '[^-+0-9 ()/.]' AND public.phone_key(a) = public.phone_key(phone)), false)
      AND (email IS NULL OR entry_email IS NULL OR lower(trim(name)) = lower(trim(entry_name)))
    )
$$;

-- As before, plus the ids of all vouchers and signups of a contact (records), for the lists in the profile.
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

-- As before, with is_same_guest().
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

REVOKE ALL ON FUNCTION public.is_same_guest(text, text, text, text[], text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_same_guest(text, text, text, text[], text, text, text) TO authenticated;
