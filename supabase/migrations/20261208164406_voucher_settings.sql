-- #69, part 2: voucher settings, the first voucher number and practice mode.

-- One row per restaurant; without one the defaults count (VOUCHER_DEFAULTS in src/lib/voucher-settings.ts).
CREATE TABLE public.voucher_settings (
  restaurant_id    uuid PRIMARY KEY REFERENCES public.restaurants (id) ON DELETE CASCADE,
  -- What guests can order on the website. Staff can always issue everything.
  offer_menu       boolean NOT NULL DEFAULT true,
  offer_wine       boolean NOT NULL DEFAULT true,
  offer_stay       boolean NOT NULL DEFAULT true,
  offer_value      boolean NOT NULL DEFAULT true,
  offer_post       boolean NOT NULL DEFAULT true,
  offer_pickup     boolean NOT NULL DEFAULT true,
  -- VAT included. Menus per guest, wine per glass and guest, the room per night.
  menu_5_cents     integer NOT NULL DEFAULT 6600   CHECK (menu_5_cents BETWEEN 1 AND 1000000),
  menu_7_cents     integer NOT NULL DEFAULT 8500   CHECK (menu_7_cents BETWEEN 1 AND 1000000),
  menu_9_cents     integer NOT NULL DEFAULT 9900   CHECK (menu_9_cents BETWEEN 1 AND 1000000),
  wine_glass_cents integer NOT NULL DEFAULT 600    CHECK (wine_glass_cents BETWEEN 0 AND 1000000),
  night_cents      integer NOT NULL DEFAULT 18000  CHECK (night_cents BETWEEN 0 AND 1000000),
  post_cents       integer NOT NULL DEFAULT 1000   CHECK (post_cents BETWEEN 0 AND 1000000),
  value_min_cents  integer NOT NULL DEFAULT 5000   CHECK (value_min_cents BETWEEN 100 AND 10000000),
  value_max_cents  integer NOT NULL DEFAULT 100000 CHECK (value_max_cents BETWEEN 100 AND 10000000),
  value_step_cents integer NOT NULL DEFAULT 5000   CHECK (value_step_cents BETWEEN 100 AND 10000000),
  -- Glasses of wine guests can add to each menu.
  pairings         jsonb   NOT NULL DEFAULT '{"5": [3], "7": [3, 5], "9": [3, 5, 7]}',
  -- After this many days an unpaid order is cancelled (#73).
  order_days       smallint NOT NULL DEFAULT 14 CHECK (order_days BETWEEN 7 AND 14),
  receipt_title    text    NOT NULL DEFAULT 'racun' CHECK (receipt_title IN ('racun', 'predracun')),
  mail_buyer       boolean NOT NULL DEFAULT true,
  practice         boolean NOT NULL DEFAULT false,
  -- Where the series starts in this app; written only by save_voucher_settings().
  first_number     integer CHECK (first_number BETWEEN 1 AND 99999),
  first_year       integer,
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CHECK (value_min_cents <= value_max_cents)
);
ALTER TABLE public.voucher_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.voucher_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.voucher_settings TO authenticated;
GRANT ALL ON TABLE public.voucher_settings TO service_role;
CREATE POLICY voucher_settings_manager_select ON public.voucher_settings FOR SELECT TO authenticated
  USING (restaurant_id IN (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- Made in practice mode: VZOREC numbers, marked as a sample everywhere, never counted.
ALTER TABLE public.vouchers ADD COLUMN is_practice boolean NOT NULL DEFAULT false;

-- The next voucher number, where the series started, and whether that can still change: only until the first one is issued.
CREATE FUNCTION public.voucher_numbers(p_restaurant_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = ''
AS $$
  WITH series AS (SELECT s.year, s.last_number FROM public.number_series s WHERE s.restaurant_id = p_restaurant_id AND s.series = 'voucher'),
  now_year AS (SELECT extract(year FROM now() AT TIME ZONE 'Europe/Ljubljana')::integer AS year),
  next AS (SELECT coalesce((SELECT s.last_number FROM series s WHERE s.year = y.year), 0) + 1 AS number, y.year FROM now_year y)
  SELECT jsonb_build_object(
    'next', CASE WHEN EXISTS (SELECT 1 FROM series) THEN 'DM-' || n.year || '-' || lpad(n.number::text, greatest(2, length(n.number::text)), '0') END,
    'first_number', (SELECT v.first_number FROM public.voucher_settings v WHERE v.restaurant_id = p_restaurant_id),
    'can_change', NOT EXISTS (SELECT 1 FROM series) OR (
      NOT EXISTS (SELECT 1 FROM public.number_series g WHERE g.restaurant_id = p_restaurant_id AND g.series LIKE 'gift\_%')
      AND (SELECT count(*) FROM series) = 1
      AND EXISTS (SELECT 1 FROM series s JOIN public.voucher_settings v ON v.restaurant_id = p_restaurant_id WHERE s.year = v.first_year AND s.last_number = v.first_number - 1)
    )
  )
  FROM next n
$$;
REVOKE ALL ON FUNCTION public.voucher_numbers(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.voucher_numbers(uuid) TO service_role;

-- Saves everything together. p_first_number: null or the same as before changes nothing.
CREATE FUNCTION public.save_voucher_settings(p_restaurant_id uuid, p_enabled boolean, p_settings jsonb, p_first_number integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  v_row public.voucher_settings;
  v_year integer := extract(year FROM now() AT TIME ZONE 'Europe/Ljubljana');
BEGIN
  INSERT INTO public.voucher_settings (restaurant_id) VALUES (p_restaurant_id) ON CONFLICT DO NOTHING;
  SELECT * INTO v_row FROM public.voucher_settings v WHERE v.restaurant_id = p_restaurant_id FOR UPDATE;

  IF p_first_number IS NOT NULL AND p_first_number IS DISTINCT FROM v_row.first_number THEN
    -- Whoever takes a number now waits, or we wait for them and see it.
    PERFORM 1 FROM public.number_series s WHERE s.restaurant_id = p_restaurant_id AND s.series = 'voucher' FOR UPDATE;
    IF NOT (public.voucher_numbers(p_restaurant_id) ->> 'can_change')::boolean THEN RAISE EXCEPTION 'voucher_numbers_in_use'; END IF;
    DELETE FROM public.number_series s WHERE s.restaurant_id = p_restaurant_id AND s.series = 'voucher';
    INSERT INTO public.number_series (restaurant_id, series, year, last_number) VALUES (p_restaurant_id, 'voucher', v_year, p_first_number - 1);
    v_row.first_number := p_first_number;
    v_row.first_year := v_year;
  END IF;

  -- Only these; the rest of p_settings is ignored.
  UPDATE public.voucher_settings v SET
    (offer_menu, offer_wine, offer_stay, offer_value, offer_post, offer_pickup, menu_5_cents, menu_7_cents, menu_9_cents, wine_glass_cents, night_cents, post_cents, value_min_cents, value_max_cents, value_step_cents, pairings, order_days, receipt_title, mail_buyer, practice) = (
      SELECT n.offer_menu, n.offer_wine, n.offer_stay, n.offer_value, n.offer_post, n.offer_pickup, n.menu_5_cents, n.menu_7_cents, n.menu_9_cents, n.wine_glass_cents, n.night_cents, n.post_cents, n.value_min_cents, n.value_max_cents, n.value_step_cents, n.pairings, n.order_days, n.receipt_title, n.mail_buyer, n.practice
      FROM jsonb_populate_record(v_row, p_settings) n
    ),
    first_number = v_row.first_number, first_year = v_row.first_year, updated_at = now()
  WHERE v.restaurant_id = p_restaurant_id;
  UPDATE public.restaurants r SET vouchers_enabled = p_enabled, updated_at = now() WHERE r.id = p_restaurant_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_voucher_settings(uuid, boolean, jsonb, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_voucher_settings(uuid, boolean, jsonb, integer) TO service_role;

-- As before, plus the orders of practice mode.
CREATE OR REPLACE FUNCTION public.take_number(
  p_restaurant_id uuid,
  p_series        text,
  p_at            timestamptz DEFAULT clock_timestamp()
)
  RETURNS text
  LANGUAGE plpgsql
  SET search_path = ''
  AS $function$
DECLARE
  v_prefix text;
  v_digits integer;
  v_year   integer := extract(year FROM p_at AT TIME ZONE 'Europe/Ljubljana');
  v_number integer;
BEGIN
  CASE p_series
    WHEN 'booking'          THEN v_prefix := 'R';      v_digits := 4; -- R-2026-0007
    WHEN 'signup'           THEN v_prefix := 'T';      v_digits := 4; -- T-2026-0042
    WHEN 'voucher_order'    THEN v_prefix := 'PR';     v_digits := 2; -- PR-2026-12
    WHEN 'voucher'          THEN v_prefix := 'DM';     v_digits := 2; -- DM-2026-11
    WHEN 'receipt_draft'    THEN v_prefix := 'R';      v_digits := 2; -- R-2026-01
    WHEN 'proforma_draft'   THEN v_prefix := 'PR-R';   v_digits := 2; -- PR-R-2026-01
    WHEN 'voucher_order_practice' THEN v_prefix := 'VZOREC-PR'; v_digits := 2; -- VZOREC-PR-2026-01
    WHEN 'voucher_practice' THEN v_prefix := 'VZOREC'; v_digits := 2; -- VZOREC-2026-01
    ELSE RAISE EXCEPTION 'Unknown number series: %', p_series;
  END CASE;

  INSERT INTO public.number_series AS s (restaurant_id, series, year, last_number)
  VALUES (p_restaurant_id, p_series, v_year, 1)
  ON CONFLICT (restaurant_id, series, year) DO UPDATE SET last_number = s.last_number + 1
  RETURNING s.last_number INTO v_number;

  -- greatest(): lpad() would cut a number that is longer than v_digits.
  RETURN v_prefix || '-' || v_year || '-'
    || lpad(v_number::text, greatest(v_digits, length(v_number::text)), '0');
END;
$function$;

-- As before, plus practice mode with its own letters.
DROP FUNCTION public.take_gift_number(uuid);
CREATE FUNCTION public.take_gift_number(p_restaurant_id uuid, p_practice boolean) RETURNS text
LANGUAGE plpgsql SET search_path = ''
AS $$
DECLARE
  v_last public.number_series;
  v_letter integer;
BEGIN
  -- Locked: nobody takes the next voucher number meanwhile.
  SELECT * INTO v_last FROM public.number_series s
  WHERE s.restaurant_id = p_restaurant_id AND s.series = CASE WHEN p_practice THEN 'voucher_practice' ELSE 'voucher' END AND s.last_number > 0
  ORDER BY s.year DESC LIMIT 1
  FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'voucher_no_number_yet'; END IF;

  INSERT INTO public.number_series AS s (restaurant_id, series, year, last_number)
  VALUES (p_restaurant_id, CASE WHEN p_practice THEN 'practice_gift_' ELSE 'gift_' END || v_last.last_number, v_last.year, 1)
  ON CONFLICT (restaurant_id, series, year) DO UPDATE SET last_number = s.last_number + 1
  RETURNING s.last_number INTO v_letter;
  IF v_letter > 26 THEN RAISE EXCEPTION 'voucher_no_letter_left'; END IF;

  RETURN CASE WHEN p_practice THEN 'VZOREC-' ELSE 'DM-' END || v_last.year || '-' || lpad(v_last.last_number::text, greatest(2, length(v_last.last_number::text)), '0') || chr(64 + v_letter);
END;
$$;
REVOKE ALL ON FUNCTION public.take_gift_number(uuid, boolean) FROM PUBLIC, anon, authenticated, service_role;

-- As before, plus practice mode, and nothing is issued before the first number is set.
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
