-- #45: yearly number series per restaurant (bookings, signups, voucher orders, vouchers, receipt drafts).
--
-- Gap-free and never reused: the counter row stays locked until the transaction that took the number ends.
-- A second transaction waits for it, and a rollback gives the number back before anyone else can see it.
-- That only holds when the number is taken in the same transaction that saves the row using it, so
-- take_number() can't be called through the API. Call it from a SECURITY DEFINER trigger or function.

CREATE TABLE public.number_series (
  restaurant_id uuid    NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  series        text    NOT NULL,
  year          integer NOT NULL,
  last_number   integer NOT NULL CHECK (last_number >= 0),
  PRIMARY KEY (restaurant_id, series, year)
);

-- No policies: nobody reads or changes the counters through the API.
ALTER TABLE public.number_series ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.number_series FROM PUBLIC, anon, authenticated, service_role;

-- Takes the next number and returns it formatted, e.g. take_number(id, 'booking') = 'R-2026-0007'.
-- The year is the Ljubljana year at p_at; pass p_at only in tests.
CREATE FUNCTION public.take_number(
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

REVOKE ALL ON FUNCTION public.take_number(uuid, text, timestamptz) FROM PUBLIC, anon, authenticated, service_role;
