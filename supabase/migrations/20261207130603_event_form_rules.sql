-- #53: what can't change once guests have signed up. Signing up locks the event row (check_event_signup), so a signup
-- and a change at the same moment can't slip past each other.
CREATE OR REPLACE FUNCTION public.check_event_capacity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
BEGIN
  IF NEW.capacity < (
    SELECT sum(s.places) FROM public.event_signups s WHERE s.event_id = NEW.id AND s.state IN ('held', 'confirmed')
  ) THEN
    RAISE EXCEPTION 'capacity_below_taken';
  END IF;

  IF (NEW.kind <> OLD.kind OR (NEW.price_mode = 'free') <> (OLD.price_mode = 'free'))
    AND EXISTS (SELECT 1 FROM public.event_signups s WHERE s.event_id = NEW.id AND s.state IN ('held', 'confirmed', 'waiting')) THEN
    RAISE EXCEPTION 'event_has_signups';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER check_event_capacity ON public.events;
CREATE TRIGGER check_event_capacity BEFORE UPDATE OF capacity, kind, price_mode ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.check_event_capacity();
