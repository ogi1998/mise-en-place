-- #74: vouchers staff are making, saved while they type, and a note with a voucher.

CREATE TABLE public.voucher_drafts (
  -- Made by the page; it becomes the request_id of the voucher, so a draft is issued only once.
  id            uuid        PRIMARY KEY,
  restaurant_id uuid        NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  -- voucherDraftSchema in src/schemas/manager/voucher-draft.ts
  draft         jsonb       NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX voucher_drafts_restaurant_id_idx ON public.voucher_drafts (restaurant_id);

-- They hold guests' details: managers read their own, only the server writes.
ALTER TABLE public.voucher_drafts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voucher_drafts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.voucher_drafts TO authenticated;
GRANT ALL ON public.voucher_drafts TO service_role;
CREATE POLICY voucher_drafts_manager_select ON public.voucher_drafts
  FOR SELECT TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- Only for staff, never printed.
ALTER TABLE public.vouchers ADD COLUMN buyer_note text CHECK (length(buyer_note) <= 280);

-- Drafts nobody touched for 30 days go, like notes 30 days after a visit.
CREATE FUNCTION public.delete_old_voucher_drafts() RETURNS void
LANGUAGE sql SET search_path = ''
AS $$
  DELETE FROM public.voucher_drafts WHERE updated_at < now() - interval '30 days'
$$;
REVOKE ALL ON FUNCTION public.delete_old_voucher_drafts() FROM PUBLIC, anon, authenticated, service_role;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    PERFORM cron.schedule('delete-old-voucher-drafts', '25 2 * * *', 'SELECT public.delete_old_voucher_drafts()');
  END IF;
END;
$$;

-- As before, plus the note and drafts with the guest's email.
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

  SELECT coalesce(array_agg(lower(x.email)), '{}') INTO v_emails
  FROM (
    SELECT s.email FROM public.event_signups s WHERE s.id = ANY (p_signups) AND s.restaurant_id = p_restaurant_id
    UNION ALL SELECT v.buyer_email FROM public.vouchers v WHERE v.id = ANY (p_vouchers) AND v.restaurant_id = p_restaurant_id
  ) x WHERE x.email <> '';

  -- Vouchers staff had begun for this guest.
  DELETE FROM public.voucher_drafts d
  WHERE d.restaurant_id = p_restaurant_id AND lower(trim(d.draft ->> 'email')) IN (
    SELECT unnest(v_emails)
    UNION SELECT lower(g.email) FROM public.guests g WHERE g.id = ANY (p_guests) AND g.email <> ''
    UNION SELECT lower(b.email) FROM public.guest_book b WHERE b.id = p_entry AND b.restaurant_id = p_restaurant_id AND b.email <> ''
  );

  -- The code stays valid: whoever was given the voucher can still use it.
  UPDATE public.vouchers SET
    buyer_name = 'Erased guest', buyer_email = '', buyer_phone = NULL, recipient_name = NULL, dedication = NULL, delivery_address = NULL, void_reason = NULL, paid_note = NULL, buyer_note = NULL, access_token = DEFAULT, request_id = NULL,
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
  WHERE (
      u.id = ANY (v_logins)
      -- Signing up for an event or ordering a voucher makes a login without a guests row; it is found by its email.
      OR (lower(u.email) = ANY (v_emails) AND NOT EXISTS (SELECT 1 FROM public.event_signups s WHERE lower(s.email) = lower(u.email))
        AND NOT EXISTS (SELECT 1 FROM public.vouchers v WHERE lower(v.buyer_email) = lower(u.email)))
    )
    AND NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = u.id)
    AND NOT EXISTS (SELECT 1 FROM public.guests g WHERE g.auth_user_id = u.id OR g.auth_id = u.id);
END;
$$;

-- As before, plus the same.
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
      SELECT jsonb_agg(to_jsonb(v) - '{id,restaurant_id,redeemed_by_guest_id,access_token,request_id,seller,receipt,lines,expiry_handled_at}'::text[] ORDER BY v.created_at)
      FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id WHERE v.id = ANY (p_vouchers)), '[]'),
    'voucher_drafts', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'name', d.draft ->> 'name', 'email', d.draft ->> 'email', 'phone', d.draft ->> 'phone', 'street', d.draft ->> 'street', 'postal_code', d.draft ->> 'postal_code', 'city', d.draft ->> 'city',
        'recipient', d.draft ->> 'gift_for', 'note', d.draft ->> 'note', 'created_at', d.created_at) ORDER BY d.created_at)
      FROM me JOIN public.voucher_drafts d ON d.restaurant_id = me.restaurant_id
      WHERE lower(trim(d.draft ->> 'email')) IN (
        SELECT lower(g.email) FROM public.guests g WHERE g.id IN (SELECT guest_id FROM own_bookings) AND g.email <> ''
        UNION SELECT lower(gb.email) FROM me JOIN public.guest_book gb ON gb.restaurant_id = me.restaurant_id WHERE gb.id = p_entry AND gb.email <> ''
        UNION SELECT lower(v.buyer_email) FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id WHERE v.id = ANY (p_vouchers) AND v.buyer_email <> ''
        UNION SELECT lower(s.email) FROM me JOIN public.event_signups s ON s.restaurant_id = me.restaurant_id WHERE s.id = ANY (p_signups) AND s.email <> '')), '[]'),
    'event_signups', coalesce((
      SELECT jsonb_agg(to_jsonb(s) - '{id,restaurant_id,event_id,guest_id,access_token,expiry_handled_at}'::text[] || jsonb_build_object('event', e.name, 'event_date', e.date) ORDER BY s.created_at)
      FROM me JOIN public.event_signups s ON s.restaurant_id = me.restaurant_id JOIN public.events e ON e.id = s.event_id WHERE s.id = ANY (p_signups)), '[]'),
    'messages_sent', coalesce((
      SELECT jsonb_agg(jsonb_build_object('type', m.type, 'recipient', m.recipient, 'language', m.language, 'status', m.status, 'created_at', m.created_at, 'sent_at', m.sent_at) ORDER BY m.created_at)
      FROM me JOIN public.messages m ON m.restaurant_id = me.restaurant_id
      WHERE m.audience = 'guest' AND (m.booking_id IN (SELECT id FROM own_bookings) OR m.voucher_id = ANY (p_vouchers) OR m.signup_id = ANY (p_signups))), '[]')
  ))
$$;

-- As before, without gifts from the house, which have no buyer; and a buyer without an email has none, not an empty one.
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
      SELECT v.id, 'voucher' AS source, v.buyer_name AS name, nullif(lower(trim(v.buyer_email)), '') AS email, v.buyer_phone AS phone, v.language, v.created_at
      FROM me JOIN public.vouchers v ON v.restaurant_id = me.restaurant_id AND v.erased_at IS NULL AND NOT v.is_gift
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
