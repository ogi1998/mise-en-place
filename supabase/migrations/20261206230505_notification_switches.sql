-- #50: which notices the restaurant wants by email. Settings › Notifications.
ALTER TABLE public.restaurants
  ADD COLUMN notify_new_booking   boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_voucher_order boolean NOT NULL DEFAULT true,
  ADD COLUMN notify_voucher_paid  boolean NOT NULL DEFAULT true;
