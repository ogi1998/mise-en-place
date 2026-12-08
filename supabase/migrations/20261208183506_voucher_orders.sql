-- #70: what guests order on the new voucher page, its price, and a private link for every voucher.

ALTER TABLE public.vouchers
  -- With a menu: for how many guests, and how many nights in the room. `wines` are the glasses for each of `wine_guests`.
  ADD COLUMN guests       smallint CHECK (guests BETWEEN 1 AND 20),
  ADD COLUMN nights       smallint CHECK (nights BETWEEN 0 AND 30),
  -- What the buyer pays, postage included, as they saw it. Parts in cents: menu, wine, stay, value, post.
  ADD COLUMN price_cents  integer CHECK (price_cents > 0),
  ADD COLUMN price_parts  jsonb,
  ADD COLUMN pay_until    date,
  ADD COLUMN consent_at   timestamptz,
  ADD COLUMN newsletter   boolean NOT NULL DEFAULT false,
  ADD COLUMN access_token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') UNIQUE,
  -- Made by the page once per order, so sending again after a lost connection finds the first one.
  ADD COLUMN request_id   uuid UNIQUE;

-- Before the new rule below, which keeps the price of a paid voucher as it is.
ALTER TABLE public.vouchers DISABLE TRIGGER guard_voucher;
UPDATE public.vouchers SET price_cents = round(amount * 100) WHERE type = 'value' AND amount > 0;
ALTER TABLE public.vouchers ENABLE TRIGGER guard_voucher;

-- As before, plus the last day to pay, and the price and the new details stay after the payment.
CREATE OR REPLACE FUNCTION public.guard_voucher() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Europe/Ljubljana')::date;
  v_from date;
  v_first_year integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('awaiting_payment', 'paid', 'gift') THEN RAISE EXCEPTION 'voucher_status_not_allowed'; END IF;
    -- Once and for all: switching practice mode later changes no voucher.
    NEW.is_practice := coalesce((SELECT s.practice FROM public.voucher_settings s WHERE s.restaurant_id = NEW.restaurant_id), false);
    NEW.order_number := CASE WHEN NEW.status = 'awaiting_payment'
      THEN public.take_number(NEW.restaurant_id, CASE WHEN NEW.is_practice THEN 'voucher_order_practice' ELSE 'voucher_order' END) END;
    NEW.voucher_number := NULL;
    -- The last day to pay; a new setting later changes no order.
    NEW.pay_until := CASE WHEN NEW.status = 'awaiting_payment'
      THEN v_today + coalesce((SELECT s.order_days FROM public.voucher_settings s WHERE s.restaurant_id = NEW.restaurant_id), 14) END;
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
    NEW.is_practice := OLD.is_practice;
    NEW.pay_until := OLD.pay_until;
    NEW.issued_at := OLD.issued_at;
    NEW.expires_at := OLD.expires_at;
    NEW.redeemed_at := OLD.redeemed_at;
    NEW.voided_at := OLD.voided_at;

    IF OLD.status <> 'awaiting_payment' AND (NEW.type, NEW.amount, NEW.courses, NEW.wines, NEW.wine_guests, NEW.hotel_addon, NEW.guests, NEW.nights, NEW.price_cents, NEW.price_parts)
      IS DISTINCT FROM (OLD.type, OLD.amount, OLD.courses, OLD.wines, OLD.wine_guests, OLD.hotel_addon, OLD.guests, OLD.nights, OLD.price_cents, OLD.price_parts) THEN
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
    IF NOT NEW.is_practice THEN
      -- The series continues the restaurant's old one, so it needs to know where.
      SELECT min(s.year) INTO v_first_year FROM public.number_series s WHERE s.restaurant_id = NEW.restaurant_id AND s.series = 'voucher';
      IF v_first_year IS NULL THEN RAISE EXCEPTION 'voucher_first_number_missing'; END IF;
      IF NEW.status = 'paid' AND extract(year FROM coalesce(NEW.paid_on, v_today)) < v_first_year THEN RAISE EXCEPTION 'voucher_paid_before_start'; END IF;
    END IF;
    IF NEW.status = 'paid' THEN
      NEW.paid_on := coalesce(NEW.paid_on, v_today);
      IF NEW.paid_on > v_today THEN RAISE EXCEPTION 'voucher_paid_in_future'; END IF;
      -- The number belongs to the year of the payment: PR-2026-40 paid in January 2027 becomes DM-2027-01.
      NEW.voucher_number := public.take_number(NEW.restaurant_id, CASE WHEN NEW.is_practice THEN 'voucher_practice' ELSE 'voucher' END, (NEW.paid_on + time '12:00') AT TIME ZONE 'Europe/Ljubljana');
      v_from := NEW.paid_on;
    ELSE
      NEW.paid_on := NULL;
      NEW.voucher_number := public.take_gift_number(NEW.restaurant_id, NEW.is_practice);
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

-- As before, plus the private link, and logins that came from a voucher order.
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

  -- The code stays valid: whoever was given the voucher can still use it.
  UPDATE public.vouchers SET
    buyer_name = 'Erased guest', buyer_email = '', buyer_phone = NULL, recipient_name = NULL, dedication = NULL, delivery_address = NULL, void_reason = NULL, access_token = DEFAULT, request_id = NULL,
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

-- As before; the private link stays out.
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
      SELECT jsonb_agg(to_jsonb(v) - '{id,restaurant_id,redeemed_by_guest_id,access_token,request_id}'::text[] ORDER BY v.created_at)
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
