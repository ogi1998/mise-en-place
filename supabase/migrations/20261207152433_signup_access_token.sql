-- #58: the guest's private link. Whoever has the token sees this one signup, so it must be impossible to guess:
-- two random UUIDs, 244 random bits. Every signup gets its own, existing ones too.
ALTER TABLE public.event_signups
  ADD COLUMN access_token text NOT NULL DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') UNIQUE;
