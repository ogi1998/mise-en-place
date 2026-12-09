-- #79: every room has table codes (R1–R2, D1–D3, B1–B5, T1–T9). They are only suggestions for a booking's table note;
-- guests never see rooms or codes. The rule that no code is in two rooms is also in src/lib/areas.ts (clashingCodes()).

ALTER TABLE public.service_areas
  ADD COLUMN code_prefix text NOT NULL DEFAULT 'R',
  ADD COLUMN first_number smallint NOT NULL DEFAULT 1,
  ADD COLUMN table_count smallint NOT NULL DEFAULT 0;

-- Rooms of now: halls in their order R, D, B (then C, E, F, …), the terrace T; the client's numbers of tables.
WITH ranked AS (
  SELECT id, is_indoor, row_number() OVER (PARTITION BY restaurant_id, is_indoor ORDER BY sort_order, created_at, id) AS n
  FROM public.service_areas
)
UPDATE public.service_areas a SET
  code_prefix = CASE WHEN r.is_indoor THEN coalesce((ARRAY['R', 'D', 'B', 'C', 'E', 'F', 'G', 'H'])[r.n], 'Z') ELSE 'T' END,
  -- A second outside room continues the T numbers.
  first_number = CASE WHEN r.is_indoor OR r.n = 1 THEN 1 ELSE least(96, 10 + (r.n - 2) * 10) END,
  table_count = CASE WHEN r.is_indoor THEN coalesce((ARRAY[2, 3, 5])[r.n], 0) WHEN r.n = 1 THEN 9 ELSE 0 END
FROM ranked r
WHERE a.id = r.id;

ALTER TABLE public.service_areas
  ADD CONSTRAINT service_areas_code_prefix CHECK (code_prefix ~ '^[A-ZČŠŽ]{1,3}$'),
  ADD CONSTRAINT service_areas_terrace_prefix CHECK (is_indoor OR code_prefix = 'T'),
  ADD CONSTRAINT service_areas_first_number CHECK (first_number BETWEEN 1 AND 96),
  ADD CONSTRAINT service_areas_table_count CHECK (table_count BETWEEN 0 AND 99 AND first_number + table_count - 1 <= 99),
  ADD CONSTRAINT service_areas_name CHECK (length(btrim(name)) BETWEEN 1 AND 40);

-- No code in two rooms of a restaurant. Checked at the end of the transaction, so a save may swap numbers between rooms.
CREATE FUNCTION public.check_table_codes() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.service_areas a JOIN public.service_areas b
      ON b.restaurant_id = a.restaurant_id AND b.id <> a.id AND b.code_prefix = a.code_prefix
    WHERE a.restaurant_id = NEW.restaurant_id AND a.table_count > 0 AND b.table_count > 0
      AND a.first_number < b.first_number + b.table_count AND b.first_number < a.first_number + a.table_count
  ) THEN
    RAISE EXCEPTION 'table_codes_overlap';
  END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.check_table_codes() FROM PUBLIC, anon, authenticated;
CREATE CONSTRAINT TRIGGER check_table_codes AFTER INSERT OR UPDATE OF code_prefix, first_number, table_count ON public.service_areas
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.check_table_codes();

-- New restaurants get the client's rooms with their codes.
CREATE OR REPLACE FUNCTION public.create_default_rooms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.service_areas (restaurant_id, name, slug, sort_order, is_indoor, is_active, code_prefix, table_count) VALUES
    (NEW.id, 'Dining hall 1', 'dining-hall-1', 1, true, true, 'R', 2),
    (NEW.id, 'Dining hall 2', 'dining-hall-2', 2, true, true, 'D', 3),
    (NEW.id, 'Dining hall 3', 'dining-hall-3', 3, true, false, 'B', 5),
    (NEW.id, 'Terrace', 'terrace', 4, false, true, 'T', 9);
  RETURN NEW;
END;
$$;

-- Rooms, codes and the guests' choice are saved together. `rooms`: [{ id, name, is_active, code_prefix, first_number, table_count }].
DROP FUNCTION public.save_service_areas(uuid[], boolean, text, text);
CREATE FUNCTION public.save_service_areas(rooms jsonb, guests_choose boolean, season_from text, season_to text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_restaurant uuid := (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid());
BEGIN
  UPDATE public.restaurants SET guests_choose_area = guests_choose, terrace_from = season_from, terrace_to = season_to WHERE id = v_restaurant;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_a_manager'; END IF;
  UPDATE public.service_areas a SET
    name = btrim(r.name),
    is_active = r.is_active,
    code_prefix = r.code_prefix,
    first_number = r.first_number,
    table_count = r.table_count,
    updated_at = now()
  FROM jsonb_to_recordset(rooms) AS r(id uuid, name text, is_active boolean, code_prefix text, first_number smallint, table_count smallint)
  WHERE a.id = r.id AND a.restaurant_id = v_restaurant
    AND (a.name, a.is_active, a.code_prefix, a.first_number, a.table_count) IS DISTINCT FROM (btrim(r.name), r.is_active, r.code_prefix, r.first_number, r.table_count);
  -- The check at the end of the transaction, now: the caller gets the error from this call.
  SET CONSTRAINTS public.check_table_codes IMMEDIATE;
END;
$$;
REVOKE ALL ON FUNCTION public.save_service_areas(jsonb, boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_service_areas(jsonb, boolean, text, text) TO authenticated;

-- Guests never see rooms (#65 reads them on the server with the secret key): only managers read their own.
DROP POLICY "public can view active service areas" ON public.service_areas;
DROP POLICY "auth_select_service_areas" ON public.service_areas;
