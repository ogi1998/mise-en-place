-- #52: places and money per event, added up in the database so long signup lists are never cut off by the API's row limit.
-- Held and confirmed signups take places; waiting ones are counted apart; expired and cancelled ones never count.
-- security_invoker: the reader's own RLS applies, so managers get only their restaurant.
CREATE VIEW public.event_totals WITH (security_invoker = true) AS
  SELECT
    s.restaurant_id,
    s.event_id,
    coalesce(sum(s.places) FILTER (WHERE s.state IN ('held', 'confirmed')), 0)::integer AS taken,
    coalesce(sum(s.places) FILTER (WHERE s.state = 'waiting'), 0)::integer AS waiting,
    coalesce(sum(s.amount_cents) FILTER (WHERE s.state IN ('held', 'confirmed') AND s.paid_at IS NOT NULL), 0)::integer AS paid_cents,
    coalesce(sum(s.amount_cents) FILTER (WHERE s.state IN ('held', 'confirmed') AND s.paid_at IS NULL), 0)::integer AS unpaid_cents
  FROM public.event_signups s
  GROUP BY s.restaurant_id, s.event_id;

REVOKE ALL ON public.event_totals FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON public.event_totals TO authenticated, service_role;
