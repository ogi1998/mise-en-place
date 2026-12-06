-- #45: correct the times of bookings saved before this release.
--
-- The app sent '2026-12-01T14:30:00' without a time zone, so the database stored 14:30 UTC, which is 15:30 (winter)
-- or 16:30 (summer) in Ljubljana. This keeps the time the guest picked and reads it as Ljubljana time.
-- From #45 on the app sends real instants. Runs once; running it again would shift the bookings again.

UPDATE public.bookings
SET start_time = (start_time AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Ljubljana',
    end_time   = (end_time   AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/Ljubljana';
