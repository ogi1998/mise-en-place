-- #51: three kinds of events, and signups for them.
--
-- Only adds to events: the live app keeps using the old columns until #52-#59 replace its screens. The defaults of
-- kind, price_mode and status describe what the old form creates. Reused as they are: name (Slovenian), capacity
-- (most places), is_public (false = a private group). cover_image and locked_area_ids go away later.

ALTER TABLE public.events
  -- restaurant = takes over the restaurant; standalone = own date and places, tables not affected;
  -- package = an offer added to a table booking on certain weekdays
  ADD COLUMN kind             text         NOT NULL DEFAULT 'restaurant' CHECK (kind IN ('restaurant', 'standalone', 'package')),
  ADD COLUMN status           text         NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'cancelled')),
  ADD COLUMN signups_closed   boolean      NOT NULL DEFAULT false,
  -- { "sl": { "label", "text", "included" }, "en": { "name", "label", "text", "included" }, ... }
  ADD COLUMN texts            jsonb        NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(texts) = 'object' AND texts - ARRAY['sl', 'en', 'it', 'de'] = '{}'),
  ADD COLUMN pictures         text[]       NOT NULL DEFAULT '{}' CHECK (cardinality(pictures) <= 4),
  ADD COLUMN notes            text         CHECK (length(notes) <= 10000), -- staff only
  ADD COLUMN price_mode       text         NOT NULL DEFAULT 'free' CHECK (price_mode IN ('person', 'menu', 'free')),
  ADD COLUMN price_cents      integer      CHECK (price_cents > 0),
  ADD COLUMN courses          smallint     CHECK (courses BETWEEN 1 AND 20),
  ADD COLUMN vat_rate         numeric(3,1) NOT NULL DEFAULT 22 CHECK (vat_rate IN (0, 5, 9.5, 22)),
  ADD COLUMN payment_days     smallint     NOT NULL DEFAULT 3 CHECK (payment_days BETWEEN 1 AND 30),
  ADD COLUMN min_places       smallint     NOT NULL DEFAULT 1, -- per signup
  ADD COLUMN max_places       smallint     NOT NULL DEFAULT 8,
  ADD COLUMN closes_hours     smallint     NOT NULL DEFAULT 24 CHECK (closes_hours BETWEEN 0 AND 8760),
  ADD COLUMN waiting_list     boolean      NOT NULL DEFAULT true,
  -- Restaurant event: the service it takes, and when guests may arrive (empty = at time_start)
  ADD COLUMN span             text         NOT NULL DEFAULT 'day' CHECK (span IN ('day', 'lunch', 'dinner')),
  ADD COLUMN arrival_times    time[]       NOT NULL DEFAULT '{}',
  -- Package: these weekdays (1 = Monday) between two dates, so many a day
  ADD COLUMN weekdays         smallint[]   NOT NULL DEFAULT '{}' CHECK (weekdays <@ ARRAY[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  ADD COLUMN valid_from       date,
  ADD COLUMN valid_until      date,
  ADD COLUMN daily_limit      integer      CHECK (daily_limit BETWEEN 1 AND 10000),
  -- A draft may have no date yet; a package never has one.
  ALTER COLUMN date           DROP NOT NULL,
  ALTER COLUMN time_start     DROP NOT NULL,
  ALTER COLUMN time_end       DROP NOT NULL,
  ADD CONSTRAINT events_id_restaurant_id_key UNIQUE (id, restaurant_id),
  ADD CONSTRAINT events_capacity_check CHECK (capacity BETWEEN 1 AND 10000),
  ADD CONSTRAINT events_places_check CHECK (min_places BETWEEN 1 AND max_places AND max_places <= 8),
  ADD CONSTRAINT events_valid_dates_check CHECK (valid_from <= valid_until),
  ADD CONSTRAINT events_package_date_check CHECK (kind <> 'package' OR date IS NULL),
  -- What guests must never see unfinished. An end before the start is on the next day (New Year's Eve 19:00-01:00).
  ADD CONSTRAINT events_published_check CHECK (status <> 'published' OR (
    (price_mode = 'free' OR price_cents IS NOT NULL)
    AND (price_mode <> 'menu' OR courses IS NOT NULL)
    AND CASE WHEN kind = 'package'
      THEN cardinality(weekdays) > 0 AND valid_from IS NOT NULL AND valid_until IS NOT NULL AND daily_limit IS NOT NULL
      ELSE date IS NOT NULL AND time_start IS NOT NULL AND time_end IS NOT NULL
    END
  ));

CREATE INDEX events_restaurant_id_date_idx ON public.events (restaurant_id, date);

-- The public key could read every event, private ones too. Now only what guests may see, and never the staff notes.
DROP POLICY events_anon_select ON public.events;
CREATE POLICY events_anon_select ON public.events
  FOR SELECT TO anon
  USING (status = 'published' AND is_public);
REVOKE ALL ON TABLE public.events FROM anon;
GRANT SELECT (
  id, restaurant_id, name, cover_image, date, time_start, time_end, capacity, is_public,
  kind, status, signups_closed, texts, pictures, price_mode, price_cents, courses, vat_rate, payment_days,
  min_places, max_places, closes_hours, waiting_list, span, arrival_times, weekdays, valid_from, valid_until, daily_limit
) ON TABLE public.events TO anon;

CREATE TABLE public.event_signups (
  id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id   uuid        NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  event_id        uuid        NOT NULL,
  reference       text        NOT NULL, -- T-2026-0042, always set by the trigger below
  guest_id        uuid        REFERENCES public.guests (id) ON DELETE SET NULL,
  name            text        NOT NULL CHECK (length(name) BETWEEN 1 AND 150),
  email           text,
  phone           text,
  note            text        CHECK (length(note) <= 2000),
  language        text        NOT NULL DEFAULT 'sl' CHECK (language IN ('sl', 'en', 'it', 'de')),
  places          smallint    NOT NULL CHECK (places BETWEEN 1 AND 8),
  arrival_time    time,
  -- held and confirmed take places; waiting, expired and cancelled don't
  state           text        NOT NULL CHECK (state IN ('held', 'confirmed', 'waiting', 'expired', 'cancelled')),
  payment_method  text        NOT NULL CHECK (payment_method IN ('bank_transfer', 'invoice', 'none')),
  amount_cents    integer     NOT NULL CHECK (amount_cents >= 0), -- the total the guest was quoted
  hold_expires_at timestamptz,
  paid_at         timestamptz,
  consent_at      timestamptz, -- empty when staff added the guest
  checked_in_at   timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, reference),
  -- An event with signups can't be deleted, only cancelled.
  FOREIGN KEY (event_id, restaurant_id) REFERENCES public.events (id, restaurant_id),
  CHECK ((payment_method = 'none') = (amount_cents = 0)),
  CHECK (state <> 'held' OR hold_expires_at IS NOT NULL)
);

CREATE INDEX event_signups_event_id_idx ON public.event_signups (event_id, created_at);
CREATE INDEX event_signups_guest_id_idx ON public.event_signups (guest_id);

-- Staff read their own restaurant's signups. Only the server writes them, with the secret key.
ALTER TABLE public.event_signups ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.event_signups FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.event_signups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.event_signups TO service_role;

CREATE POLICY event_signups_manager_select ON public.event_signups
  FOR SELECT TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- Gives a signup its number and refuses it with 'event_full' when the places are gone. The event row stays locked
-- until the transaction ends, so of two guests taking the last place at the same moment the second one waits and is refused.
CREATE FUNCTION public.check_event_signup() RETURNS trigger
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

  -- Marking a signup paid or moving it from held to confirmed takes nothing new.
  IF NEW.state IN ('held', 'confirmed')
    AND (TG_OP = 'INSERT' OR OLD.state NOT IN ('held', 'confirmed') OR NEW.places > OLD.places) THEN
    SELECT coalesce(sum(s.places), 0) INTO v_taken
    FROM public.event_signups s
    WHERE s.event_id = NEW.event_id AND s.id <> NEW.id AND s.state IN ('held', 'confirmed');
    IF v_taken + NEW.places > v_event.capacity THEN
      RAISE EXCEPTION 'event_full';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.reference := public.take_number(NEW.restaurant_id, 'signup');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_event_signup BEFORE INSERT OR UPDATE ON public.event_signups
  FOR EACH ROW EXECUTE FUNCTION public.check_event_signup();

-- The other way around: the most places can't go below what is already taken.
CREATE FUNCTION public.check_event_capacity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.capacity < (
    SELECT sum(s.places) FROM public.event_signups s WHERE s.event_id = NEW.id AND s.state IN ('held', 'confirmed')
  ) THEN
    RAISE EXCEPTION 'capacity_below_taken';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER check_event_capacity BEFORE UPDATE OF capacity ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.check_event_capacity();

REVOKE ALL ON FUNCTION public.check_event_signup(), public.check_event_capacity() FROM PUBLIC, anon, authenticated;

-- Search (#49) also finds signups of events from 30 days ago on, and marks drafts and cancelled events.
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
