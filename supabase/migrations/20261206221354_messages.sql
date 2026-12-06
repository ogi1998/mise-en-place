-- #48: log of every message the app sends to guests and to the restaurant.
-- Used for the daily limit per address and later for Send again, Download data and the notifications bell.

CREATE TABLE public.messages (
  id            uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id uuid        NOT NULL REFERENCES public.restaurants (id) ON DELETE CASCADE,
  audience      text        NOT NULL CHECK (audience IN ('guest', 'owner')),
  type          text        NOT NULL,
  recipient     text        NOT NULL,
  language      text        NOT NULL CHECK (language IN ('sl', 'en', 'it', 'de')),
  -- Deleting a booking or voucher deletes its messages too.
  booking_id    uuid        REFERENCES public.bookings (id) ON DELETE CASCADE,
  voucher_id    uuid        REFERENCES public.vouchers (id) ON DELETE CASCADE,
  -- held = not sent because the address reached its daily limit
  status        text        NOT NULL DEFAULT 'sending' CHECK (status IN ('sending', 'sent', 'failed', 'held')),
  provider_id   text,
  error         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  sent_at       timestamptz
);

CREATE INDEX messages_recipient_created_at_idx ON public.messages (recipient, created_at);
CREATE INDEX messages_restaurant_created_at_idx ON public.messages (restaurant_id, created_at DESC);
CREATE INDEX messages_booking_id_idx ON public.messages (booking_id);
CREATE INDEX messages_voucher_id_idx ON public.messages (voucher_id);

-- Staff can read their own restaurant's log. Only the server writes it, with the secret key.
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.messages FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.messages TO service_role;

CREATE POLICY messages_manager_select ON public.messages
  FOR SELECT TO authenticated
  USING (restaurant_id = (SELECT p.restaurant_id FROM public.profiles p WHERE p.id = auth.uid()));
