-- #71, part 1: what the pro-forma and the receipt of a voucher say, as it was then, and a private place for the PDFs.

ALTER TABLE public.vouchers
  -- Business and bank details when it was ordered.
  ADD COLUMN seller  jsonb,
  -- The same when it was paid, and the receipt title from the settings: {"seller": …, "title": "racun"}.
  ADD COLUMN receipt jsonb,
  -- What was sold, with quantity, price and VAT, as it is printed: [{"text", "count", "unit", "cents", "vat"}].
  ADD COLUMN lines   jsonb;

-- Papers that were issued never change, also when a template does. No policies: only the server opens them.
INSERT INTO storage.buckets (id, name, public) VALUES ('voucher-documents', 'voucher-documents', false);

CREATE FUNCTION public.voucher_seller(p_restaurant_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'name', r.name, 'phone', r.phone, 'email', r.email, 'business_name', r.business_name, 'address', r.address, 'postal_code', r.postal_code, 'city', r.city,
    'vat_id', r.vat_id, 'bank_name', r.bank_name, 'bank_iban', r.bank_iban, 'upn_purpose_code', r.upn_purpose_code)
  FROM public.restaurants r WHERE r.id = p_restaurant_id
$$;
REVOKE ALL ON FUNCTION public.voucher_seller(uuid) FROM PUBLIC, anon, authenticated, service_role;

-- As before, plus the details for the documents.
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
    -- For the documents: later changes in Settings must not change them.
    NEW.seller := public.voucher_seller(NEW.restaurant_id);
    NEW.receipt := NULL;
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
    NEW.seller := OLD.seller;
    NEW.receipt := OLD.receipt;
    NEW.issued_at := OLD.issued_at;
    NEW.expires_at := OLD.expires_at;
    NEW.redeemed_at := OLD.redeemed_at;
    NEW.voided_at := OLD.voided_at;

    IF OLD.status <> 'awaiting_payment' AND (NEW.type, NEW.amount, NEW.courses, NEW.wines, NEW.wine_guests, NEW.hotel_addon, NEW.guests, NEW.nights, NEW.price_cents, NEW.price_parts, NEW.lines)
      IS DISTINCT FROM (OLD.type, OLD.amount, OLD.courses, OLD.wines, OLD.wine_guests, OLD.hotel_addon, OLD.guests, OLD.nights, OLD.price_cents, OLD.price_parts, OLD.lines) THEN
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
      NEW.receipt := jsonb_build_object('seller', public.voucher_seller(NEW.restaurant_id),
        'title', coalesce((SELECT s.receipt_title FROM public.voucher_settings s WHERE s.restaurant_id = NEW.restaurant_id), 'racun'));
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

-- As before; the restaurant's own details are not the guest's data.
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
      SELECT jsonb_agg(to_jsonb(v) - '{id,restaurant_id,redeemed_by_guest_id,access_token,request_id,seller,receipt,lines}'::text[] ORDER BY v.created_at)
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

-- Vouchers from before get today's details.
ALTER TABLE public.vouchers DISABLE TRIGGER guard_voucher;
UPDATE public.vouchers v SET
  seller = public.voucher_seller(v.restaurant_id),
  receipt = CASE WHEN v.paid_on IS NOT NULL THEN jsonb_build_object('seller', public.voucher_seller(v.restaurant_id), 'title', 'racun') END;
ALTER TABLE public.vouchers ENABLE TRIGGER guard_voucher;
