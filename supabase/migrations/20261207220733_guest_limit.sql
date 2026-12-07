-- #62, part 2: the guest limit, the only limit for table bookings. It replaces the search for a free table; booking_tables
-- is no longer used, but stays with the hidden table code (#81).

-- The standard for every date.
ALTER TABLE public.restaurants ADD COLUMN guest_limit integer NOT NULL DEFAULT 60 CHECK (guest_limit BETWEEN 1 AND 500);

-- Dates with their own number, kept until staff go back to the standard (= delete the row). 0 closes the date online.
CREATE TABLE public.guest_limits (
  restaurant_id uuid    NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  date          date    NOT NULL,
  guests        integer NOT NULL CHECK (guests BETWEEN 0 AND 500),
  PRIMARY KEY (restaurant_id, date)
);

ALTER TABLE public.guest_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.guest_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guest_limits TO authenticated, service_role;

CREATE POLICY guest_limits_manager_all ON public.guest_limits
  FOR ALL TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()))
  WITH CHECK (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- Staff added it over the limit. Sent by the server as "Add anyway"; the trigger keeps it only when the day really was full.
ALTER TABLE public.bookings ADD COLUMN over_limit boolean NOT NULL DEFAULT false;

CREATE INDEX bookings_day_idx ON public.bookings (restaurant_id, booking_date);

-- As before, plus the guest limit. Lowering a limit changes no booking: only what takes new places is checked.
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
