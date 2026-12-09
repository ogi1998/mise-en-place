-- #75: Seated can be undone too, like No-show and Cancelled: back to the status before, until the end of the booking's day.
-- Bookings that are already seated don't know theirs, so they stay.

CREATE OR REPLACE FUNCTION public.guard_booking() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $$
DECLARE
  c_holds_place CONSTANT text[] := ARRAY['requested', 'awaiting_payment', 'confirmed', 'seated'];
  v_takes_places boolean;
  v_takes_packages boolean;
  v_daily_limit integer;
  v_taken integer;
  v_limit integer;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_takes_places := NEW.status = ANY (c_holds_place);
    v_takes_packages := v_takes_places;
    NEW.previous_status := NULL;
    -- A package is paid in advance, after staff accepted the request.
    IF NEW.package_id IS NOT NULL AND NEW.status <> 'requested' THEN RAISE EXCEPTION 'booking_status_not_allowed'; END IF;
    NEW.paid_at := NULL;
    NEW.payment_due_at := NULL;
    IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
    -- Guests can't go over the limit, whatever is sent.
    IF NEW.source = 'online' THEN NEW.over_limit := false; END IF;
  ELSE
    NEW.booking_number := OLD.booking_number;
    NEW.previous_status := OLD.previous_status;
    -- What was ordered stays as the guest saw it.
    NEW.package_id := OLD.package_id;
    NEW.package_count := OLD.package_count;
    NEW.package_cents := OLD.package_cents;

    -- Only bookings that hold a place can be moved.
    IF (NEW.booking_date, NEW.start_time, NEW.end_time) IS DISTINCT FROM (OLD.booking_date, OLD.start_time, OLD.end_time)
      AND OLD.status <> ALL (c_holds_place) THEN
      RAISE EXCEPTION 'booking_not_movable';
    END IF;

    IF NEW.status = OLD.status THEN
      NULL;
    ELSIF OLD.status IN ('no_show', 'cancelled') OR (OLD.status = 'seated' AND NEW.status <> 'cancelled') THEN
      -- Undo: back to exactly the status before, until the end of the booking's day.
      IF NEW.status IS DISTINCT FROM OLD.previous_status OR OLD.booking_date < (now() AT TIME ZONE 'Europe/Ljubljana')::date THEN
        RAISE EXCEPTION 'booking_status_not_allowed';
      END IF;
      NEW.previous_status := NULL;
      NEW.cancelled_at := NULL;
      NEW.cancellation_reason := NULL;
      NEW.expiry_handled_at := NULL;
    ELSIF (OLD.status = 'requested' AND NEW.status IN ('declined', 'seated', 'no_show', 'cancelled'))
      -- With a package, confirmed only once it is paid.
      OR (OLD.status = 'requested' AND NEW.status = CASE WHEN NEW.package_id IS NULL THEN 'confirmed' ELSE 'awaiting_payment' END)
      OR (OLD.status = 'awaiting_payment' AND NEW.status = 'confirmed' AND NEW.paid_at IS NOT NULL)
      OR (OLD.status = 'awaiting_payment' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'confirmed' AND NEW.status IN ('seated', 'no_show', 'cancelled'))
      OR (OLD.status = 'seated' AND NEW.status = 'cancelled') THEN
      IF NEW.status = 'confirmed' THEN NEW.confirmed_at := now(); END IF;
      IF NEW.status = 'cancelled' THEN NEW.cancelled_at := now(); END IF;
      IF NEW.status IN ('seated', 'no_show', 'cancelled') THEN NEW.previous_status := OLD.status; END IF;
    ELSE
      RAISE EXCEPTION 'booking_status_not_allowed';
    END IF;

    v_takes_packages := NEW.status = ANY (c_holds_place) AND (OLD.status <> ALL (c_holds_place) OR NEW.booking_date <> OLD.booking_date);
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

  IF v_takes_packages AND NEW.package_id IS NOT NULL THEN
    -- Under the lock of the day from above: whoever takes packages takes places too.
    SELECT e.daily_limit INTO v_daily_limit
    FROM public.events e
    WHERE e.id = NEW.package_id AND e.restaurant_id = NEW.restaurant_id AND e.kind = 'package' AND (e.status = 'published' OR TG_OP = 'UPDATE')
    FOR SHARE;
    SELECT coalesce(sum(b.package_count), 0) INTO v_taken
    FROM public.bookings b
    WHERE b.package_id = NEW.package_id AND b.booking_date = NEW.booking_date AND b.status = ANY (c_holds_place) AND b.id <> NEW.id;
    IF v_daily_limit IS NULL OR v_taken + NEW.package_count > v_daily_limit THEN
      RAISE EXCEPTION 'package_full';
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN NEW.booking_number := public.take_number(NEW.restaurant_id, 'booking'); END IF;
  RETURN NEW;
END;
$$;
