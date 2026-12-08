-- #65: rooms are only open or closed, and a booking has the guests' wish (Inside, Terrace, no preference) instead of a room.

-- New bookings have no room; old ones keep theirs. Deleting a room used to delete its bookings.
ALTER TABLE public.bookings
  ALTER COLUMN service_area_id DROP NOT NULL,
  DROP CONSTRAINT bookings_service_area_id_fkey,
  ADD CONSTRAINT bookings_service_area_id_fkey FOREIGN KEY (service_area_id) REFERENCES public.service_areas (id) ON DELETE SET NULL;

-- booking_rules is no longer read: online booking has fixed limits (src/lib/bookings.ts). The table goes with #98.
DROP TRIGGER on_service_area_created ON public.service_areas;
DROP FUNCTION public.create_default_booking_rules();

ALTER TABLE public.restaurants
  -- Guests choose Inside or Terrace, while the terrace is open and on days in its season.
  ADD COLUMN guests_choose_area boolean NOT NULL DEFAULT false,
  -- First and last day of the terrace season, 'MM-DD', the same every year.
  ADD COLUMN terrace_from text NOT NULL DEFAULT '07-01' CHECK (terrace_from ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'),
  ADD COLUMN terrace_to text NOT NULL DEFAULT '09-13' CHECK (terrace_to ~ '^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$'),
  ADD CONSTRAINT restaurants_terrace_season_check CHECK (terrace_from <> terrace_to);

-- The rooms a new restaurant starts with. Names and more rooms: #79.
CREATE FUNCTION public.create_default_rooms() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.service_areas (restaurant_id, name, slug, sort_order, is_indoor, is_active) VALUES
    (NEW.id, 'Dining hall 1', 'dining-hall-1', 1, true, true),
    (NEW.id, 'Dining hall 2', 'dining-hall-2', 2, true, true),
    (NEW.id, 'Dining hall 3', 'dining-hall-3', 3, true, false),
    (NEW.id, 'Terrace', 'terrace', 4, false, true);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.create_default_rooms() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_restaurant_created AFTER INSERT ON public.restaurants FOR EACH ROW EXECUTE FUNCTION public.create_default_rooms();

-- "Save areas": everything or nothing. Runs with the manager's own rights, for their own restaurant.
CREATE FUNCTION public.save_service_areas(open_rooms uuid[], guests_choose boolean, season_from text, season_to text) RETURNS void
LANGUAGE plpgsql SECURITY INVOKER SET search_path = ''
AS $$
DECLARE
  v_restaurant uuid := (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid());
BEGIN
  UPDATE public.restaurants SET guests_choose_area = guests_choose, terrace_from = season_from, terrace_to = season_to WHERE id = v_restaurant;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_a_manager'; END IF;
  UPDATE public.service_areas a SET is_active = a.id = ANY (open_rooms), updated_at = now()
  WHERE a.restaurant_id = v_restaurant AND a.is_active <> (a.id = ANY (open_rooms));
END;
$$;
REVOKE ALL ON FUNCTION public.save_service_areas(uuid[], boolean, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_service_areas(uuid[], boolean, text, text) TO authenticated;
