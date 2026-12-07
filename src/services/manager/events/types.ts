import type { Database } from '@/types/supabase'

type Row = Database['public']['Tables']['events']['Row']

export type EventKind = 'restaurant' | 'standalone' | 'package'

/** Date and times are empty for packages and unfinished drafts. */
export type Event = Pick<
  Row,
  | 'id' | 'restaurant_id' | 'name' | 'cover_image' | 'date' | 'time_start' | 'time_end' | 'capacity' | 'is_public'
  | 'locked_area_ids' | 'signups_closed' | 'closes_hours' | 'price_cents' | 'weekdays' | 'valid_from' | 'valid_until' | 'daily_limit'
> & {
  kind: EventKind
  status: 'draft' | 'published' | 'cancelled'
  price_mode: 'person' | 'menu' | 'free'
}

/** Places taken (held and confirmed), places on the waiting list, and the money of the taken ones. */
export type EventTotals = { taken: number; waiting: number; paid_cents: number; unpaid_cents: number }

export type EventWithTotals = Event & EventTotals

/** What the old form saves; #53 replaces it. */
export type EventFormPayload = Pick<Event, 'name' | 'cover_image' | 'date' | 'time_start' | 'time_end' | 'capacity' | 'is_public' | 'locked_area_ids'>
