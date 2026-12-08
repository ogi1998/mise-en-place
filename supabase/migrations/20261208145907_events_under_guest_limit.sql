-- #59, part 1: guests of a restaurant event count towards the day's guest limit, together with table bookings.

-- Guests with a place at restaurant events of a day. getEventGuests() in the app counts the same.
CREATE FUNCTION public.event_guests_on(p_restaurant_id uuid, p_date date, p_except uuid DEFAULT NULL) RETURNS integer
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT coalesce(sum(s.places), 0)::integer
  FROM public.events e JOIN public.event_signups s ON s.event_id = e.id
  WHERE e.restaurant_id = p_restaurant_id AND e.date = p_date AND e.kind = 'restaurant' AND e.status <> 'cancelled'
    AND s.state IN ('held', 'confirmed') AND s.id IS DISTINCT FROM p_except
$$;
-- Only for the two triggers below, which run as the owner.
REVOKE ALL ON FUNCTION public.event_guests_on(uuid, date, uuid) FROM PUBLIC, anon, authenticated, service_role;

-- As before, plus the guests of restaurant events.
CREATE OR REPLACE FUNCTION public.guard_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  c_holds_place CONSTANT text[] := ARRAY['requested', 'confirmed', 'seated'];
  v_takes_places boolean;
  v_taken integer;
  v_limit integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_takes_places := NEW.status = ANY (c_holds_place);
    NEW.previous_status := NULL;
    IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
    -- Guests can't go over the limit, whatever is sent.
    IF NEW.source = 'online' THEN NEW.over_limit := false; END IF;
  ELSE
    NEW.booking_number := OLD.booking_number;
    NEW.previous_status := OLD.previous_status;

    -- Only bookings that hold a place can be moved.
    IF (NEW.booking_date, NEW.start_time, NEW.end_time) IS DISTINCT FROM (OLD.booking_date, OLD.start_time, OLD.end_time)
      AND OLD.status <> ALL (c_holds_place) THEN
      RAISE EXCEPTION 'booking_not_movable';
    END IF;

    IF NEW.status = OLD.status THEN
      NULL;
    ELSIF OLD.status IN ('no_show', 'cancelled') THEN
      -- Undo: back to exactly the status before, until the end of the booking's day.
      IF NEW.status IS DISTINCT FROM OLD.previous_status OR OLD.booking_date < (now() AT TIME ZONE 'Europe/Ljubljana')::date THEN
        RAISE EXCEPTION 'booking_status_not_allowed';
      END IF;
      NEW.previous_status := NULL;
      NEW.cancelled_at := NULL;
      NEW.cancellation_reason := NULL;
    ELSIF (OLD.status = 'requested' AND NEW.status IN ('confirmed', 'declined', 'seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'confirmed' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'seated' AND NEW.status = 'cancelled') THEN
      IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
      IF NEW.status = 'cancelled' THEN NEW.cancelled_at := now(); END IF;
      IF NEW.status IN ('no_show', 'cancelled') THEN NEW.previous_status := OLD.status; END IF;
    ELSE
      RAISE EXCEPTION 'booking_status_not_allowed';
    END IF;

    v_takes_places := NEW.status = ANY (c_holds_place)
      AND (OLD.status <> ALL (c_holds_place) OR NEW.booking_date <> OLD.booking_date OR NEW.party_size > OLD.party_size);
  END IF;

  IF v_takes_places THEN
    -- One at a time per day: whoever waits here counts the guests of the one before.
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.restaurant_id || ' ' || NEW.booking_date, 62));
    SELECT coalesce(sum(b.party_size), 0) INTO v_taken
    FROM public.bookings b
    WHERE b.restaurant_id = NEW.restaurant_id AND b.booking_date = NEW.booking_date AND b.status = ANY (c_holds_place) AND b.id <> NEW.id;
    v_taken := v_taken + public.event_guests_on(NEW.restaurant_id, NEW.booking_date);
    SELECT coalesce(l.guests, r.guest_limit) INTO v_limit
    FROM public.restaurants r LEFT JOIN public.guest_limits l ON l.restaurant_id = r.id AND l.date = NEW.booking_date
    WHERE r.id = NEW.restaurant_id;

    IF v_taken + NEW.party_size <= v_limit THEN
      NEW.over_limit := false;
    ELSIF NOT NEW.over_limit THEN
      RAISE EXCEPTION 'day_full';
    END IF;
  ELSE
    -- Nobody can set or remove the mark later.
    NEW.over_limit := TG_OP = 'UPDATE' AND OLD.over_limit;
  END IF;

  IF TG_OP = 'INSERT' THEN NEW.booking_number := public.take_number(NEW.restaurant_id, 'booking'); END IF;
  RETURN NEW;
END;
$$;

-- As before, plus the day's guest limit for restaurant events. Lowering a limit changes no signup.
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

    -- A restaurant event shares the day's guest limit with table bookings. Same lock as guard_booking(), after the event's.
    IF v_event.kind = 'restaurant' AND v_event.date IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(NEW.restaurant_id || ' ' || v_event.date, 62));
      SELECT coalesce(sum(b.party_size), 0) + public.event_guests_on(NEW.restaurant_id, v_event.date, NEW.id) INTO v_taken
      FROM public.bookings b
      WHERE b.restaurant_id = NEW.restaurant_id AND b.booking_date = v_event.date AND b.status IN ('requested', 'confirmed', 'seated');
      IF v_taken + NEW.places > (
        SELECT coalesce(l.guests, r.guest_limit)
        FROM public.restaurants r LEFT JOIN public.guest_limits l ON l.restaurant_id = r.id AND l.date = v_event.date
        WHERE r.id = NEW.restaurant_id
      ) THEN
        RAISE EXCEPTION 'day_full';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.reference := public.take_number(NEW.restaurant_id, 'signup');
  END IF;
  RETURN NEW;
END;
$$;
