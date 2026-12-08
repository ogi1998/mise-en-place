-- #64: opening hours per service, for the whole restaurant. They replace weekly_schedules and special_days, which stay
-- until the cleanup (#98) so the old code keeps working until the new one is live.

-- No row = the starting hours in src/lib/opening-hours.ts. The server checks the content (openingHoursSchema) and is the
-- only one that writes; managers read.
CREATE TABLE public.opening_hours (
  restaurant_id uuid PRIMARY KEY REFERENCES public.restaurants (id) ON DELETE CASCADE,
  -- First and last day of summer, 'MM-DD', the same every year.
  summer_from   text NOT NULL CHECK (summer_from ~ '^\d\d-\d\d$'),
  summer_to     text NOT NULL CHECK (summer_to ~ '^\d\d-\d\d$'),
  -- Minutes between the times guests can book.
  slot_interval smallint NOT NULL CHECK (slot_interval IN (15, 30, 60)),
  -- Monday to Sunday, each a list of services: [{ "from": "12:00", "to": "15:00", "last": 60 }], empty = closed.
  summer        jsonb NOT NULL CHECK (jsonb_typeof(summer) = 'array' AND jsonb_array_length(summer) = 7),
  rest          jsonb NOT NULL CHECK (jsonb_typeof(rest) = 'array' AND jsonb_array_length(rest) = 7),
  -- Every year: [{ "on": "12-24" | "easter" | "easter-monday", "name": "Christmas Eve", "services": [] }]
  holidays      jsonb NOT NULL CHECK (jsonb_typeof(holidays) = 'array'),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (summer_from <> summer_to)
);

ALTER TABLE public.opening_hours ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.opening_hours FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.opening_hours TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.opening_hours TO service_role;

CREATE POLICY opening_hours_manager_select ON public.opening_hours
  FOR SELECT TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));

-- Single days or ranges when the restaurant is closed. The reason is only for staff.
CREATE TABLE public.closed_dates (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  date_from     date NOT NULL,
  date_to       date NOT NULL,
  reason        text CHECK (length(trim(reason)) > 0 AND length(reason) <= 80),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (date_to BETWEEN date_from AND date_from + 366)
);
CREATE INDEX closed_dates_restaurant_idx ON public.closed_dates (restaurant_id, date_to);

ALTER TABLE public.closed_dates ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.closed_dates FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.closed_dates TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.closed_dates TO service_role;

CREATE POLICY closed_dates_manager_all ON public.closed_dates
  FOR ALL TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()))
  WITH CHECK (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));
