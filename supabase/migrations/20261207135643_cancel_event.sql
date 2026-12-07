-- #54: cancelling an event cancels its signups in the same step: all or nothing.
-- Returns the signups that were cancelled, for the emails (#56). Nobody is refunded; paid_at stays, so staff see whom to refund.
CREATE FUNCTION public.cancel_event(p_restaurant_id uuid, p_event_id uuid) RETURNS SETOF uuid
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  UPDATE public.events SET status = 'cancelled', updated_at = now()
  WHERE id = p_event_id AND restaurant_id = p_restaurant_id AND status <> 'cancelled';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'event_cancelled';
  END IF;

  RETURN QUERY
  UPDATE public.event_signups s SET state = 'cancelled'
  WHERE s.event_id = p_event_id AND s.state IN ('held', 'confirmed', 'waiting')
  RETURNING s.id;
END;
$$;

-- Only the server, after checking the manager.
REVOKE ALL ON FUNCTION public.cancel_event(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_event(uuid, uuid) TO service_role;

-- A guest who signs up at the moment of cancelling waits for the event's lock; afterwards the event is cancelled and the
-- signup must be refused. Otherwise unchanged from #51.
CREATE OR REPLACE FUNCTION public.check_event_signup() RETURNS trigger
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

  IF v_event.status = 'cancelled' AND NEW.state IN ('held', 'confirmed', 'waiting')
    AND (TG_OP = 'INSERT' OR OLD.state NOT IN ('held', 'confirmed', 'waiting')) THEN
    RAISE EXCEPTION 'event_cancelled';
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
