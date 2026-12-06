-- #46: the language a guest used is saved with the booking or order; later messages use it.
ALTER TABLE public.bookings
  ADD COLUMN language text NOT NULL DEFAULT 'sl' CHECK (language IN ('sl', 'en', 'it', 'de'));
ALTER TABLE public.vouchers
  ADD COLUMN language text NOT NULL DEFAULT 'sl' CHECK (language IN ('sl', 'en', 'it', 'de'));

-- The voucher page was English only until now, so those buyers keep getting English.
UPDATE public.vouchers SET language = 'en';

-- Guest pages support sl, en, it and de, and Slovenian is always on. default_language is no longer used.
UPDATE public.restaurants
SET available_languages = ARRAY(
  SELECT code FROM unnest(ARRAY['sl', 'en', 'it', 'de']) AS code
  WHERE code = 'sl' OR code = ANY (available_languages)
);

-- Repair: 20261206183000 (#45) also moved the 7 sample bookings of "kova". They were inserted by a script with
-- correct times, not by the booking form, so this puts them back. All were created in the same instant.
UPDATE public.bookings b
SET start_time = (b.start_time AT TIME ZONE 'Europe/Ljubljana') AT TIME ZONE 'UTC',
    end_time   = (b.end_time   AT TIME ZONE 'Europe/Ljubljana') AT TIME ZONE 'UTC'
FROM public.restaurants r
WHERE r.id = b.restaurant_id
  AND r.slug = 'kova'
  AND b.created_at = '2026-04-21 08:29:42.062914+00';
