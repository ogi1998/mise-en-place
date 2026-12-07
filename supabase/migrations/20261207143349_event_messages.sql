-- #56: messages about events.

-- One switch for the owner's notices: a place became free, a payment arrived too late, guests we could not email.
ALTER TABLE public.restaurants ADD COLUMN notify_events boolean NOT NULL DEFAULT true;

-- Deleting a signup deletes its messages too, like bookings and vouchers.
ALTER TABLE public.messages ADD COLUMN signup_id uuid REFERENCES public.event_signups (id) ON DELETE CASCADE;
CREATE INDEX messages_signup_id_idx ON public.messages (signup_id);

-- Set by the app once it has dealt with an expired hold, so the owner hears about it once.
ALTER TABLE public.event_signups ADD COLUMN expiry_handled_at timestamptz;

-- The database can't send emails. After expiring holds (#55) the same job calls the live site, only when there is
-- something to tell; if the site doesn't answer, it tries again 5 minutes later. The address changes with the domain.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_net;
    PERFORM cron.schedule('expire-unpaid-signups', '*/5 * * * *', $job$
      SELECT public.expire_unpaid_signups();
      SELECT net.http_post(url := 'https://mise-en-place-ashen.vercel.app/api/jobs/expired-holds')
      WHERE EXISTS (SELECT 1 FROM public.event_signups WHERE state = 'expired' AND expiry_handled_at IS NULL);
    $job$);
  END IF;
END;
$$;
