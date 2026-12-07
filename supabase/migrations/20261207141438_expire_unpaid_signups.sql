-- #55: a place held for a bank transfer becomes free by itself when the time to pay is over.
CREATE FUNCTION public.expire_unpaid_signups() RETURNS void
LANGUAGE plpgsql SET search_path = ''
AS $$
BEGIN
  -- Events first, in one order: cancelling and signing up lock the event before its signups too, so they can't block each other.
  PERFORM 1 FROM public.events e
  WHERE e.id IN (SELECT s.event_id FROM public.event_signups s WHERE s.state = 'held' AND s.hold_expires_at <= now())
  ORDER BY e.id
  FOR NO KEY UPDATE;

  UPDATE public.event_signups SET state = 'expired' WHERE state = 'held' AND hold_expires_at <= now();
END;
$$;

-- Nobody calls it through the API; the job below runs as the owner.
REVOKE ALL ON FUNCTION public.expire_unpaid_signups() FROM PUBLIC, anon, authenticated, service_role;

CREATE INDEX event_signups_hold_expires_at_idx ON public.event_signups (hold_expires_at) WHERE state = 'held';

-- Every 5 minutes, inside the database. The test database has no pg_cron.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.schedule('expire-unpaid-signups', '*/5 * * * *', 'SELECT public.expire_unpaid_signups()');
  END IF;
END;
$$;
