import type { Database } from '@/types/supabase'

type Row = Database['public']['Tables']['events']['Row']

export type EventKind = 'restaurant' | 'standalone' | 'package'

/** Date and times are empty for packages and unfinished drafts. */
export type Event = Pick<
  Row,
  | 'id' | 'restaurant_id' | 'name' | 'date' | 'time_start' | 'time_end' | 'capacity' | 'is_public'
  | 'signups_closed' | 'closes_hours' | 'price_cents' | 'weekdays' | 'valid_from' | 'valid_until' | 'daily_limit' | 'people_per_package' | 'waiting_list' | 'courses' | 'notes' | 'arrival_times' | 'payment_days'
> & {
  kind: EventKind
  status: 'draft' | 'published' | 'cancelled'
  price_mode: 'person' | 'menu' | 'free'
}

/** Places taken (held and confirmed), places on the waiting list, and the money of the taken ones. */
export type EventTotals = { taken: number; waiting: number; paid_cents: number; unpaid_cents: number }

export type EventWithTotals = Event & EventTotals

/** Everything about one event, for its form. */
export type EventRecord = Row & Pick<Event, 'kind' | 'status' | 'price_mode'> & EventTotals
