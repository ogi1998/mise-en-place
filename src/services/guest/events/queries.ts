import 'server-only'
import { today } from '@/lib/dates'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getDayGuests } from '@/services/bookings/guest-limit'
import type { Event } from '@/services/manager/events/types'
import type { BookableRow } from './booking'
import { guestEvent, type GuestEvent } from './view'

/**
 * These use the secret key, because the number of places taken comes from signups, which the public can't read. What
 * reaches a page must go through guestEvent() or bookableEvent(), which let only public facts out.
 */
const COLUMNS = 'id, kind, status, name, texts, date, time_start, time_end, valid_until, capacity, signups_closed, closes_hours, is_public, price_mode, price_cents'

type Narrow = Pick<Event, 'kind' | 'status' | 'price_mode'>

/**
 * A restaurant event shares the day's guest limit with table bookings, so it may have fewer places left than its own number
 * says. null when the limit couldn't be loaded.
 */
async function underDayLimit<T extends { kind: string; date: string | null; capacity: number | null; taken: number }>(restaurantId: string, row: T): Promise<T | null> {
  if (row.kind !== 'restaurant' || !row.date) return row
  const day = await getDayGuests(createAdminSupabaseClient(), restaurantId, row.date)
  return day && { ...row, capacity: Math.min(row.capacity ?? Infinity, row.taken + Math.max(0, day.limit - day.guests)) }
}

type Filter = { kind?: 'restaurant'; from?: string; until?: string; limit?: number }

/** Events guests can see, soonest first. */
async function visibleEvents(restaurantId: string, { kind, from = today(), until, limit = 500 }: Filter): Promise<GuestEvent[]> {
  const supabase = createAdminSupabaseClient()
  let query = supabase
    .from('events')
    .select(COLUMNS)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'published')
    .eq('is_public', true)
    .neq('kind', 'package')
    .gte('date', from)
  if (kind) query = query.eq('kind', kind)
  if (until) query = query.lte('date', until)
  const { data, error } = await query.order('date').order('time_start').limit(limit)
  if (error) {
    console.error('[visibleEvents]', error)
    return []
  }

  const { data: totals, error: totalsError } = await supabase.from('event_totals').select('event_id, taken').in('event_id', data.map((event) => event.id))
  if (totalsError) {
    console.error('[visibleEvents] totals', totalsError)
    return []
  }
  const taken = new Map(totals.map((row) => [row.event_id, row.taken ?? 0]))
  const now = new Date()
  const rows = await Promise.all(data.map((row) => underDayLimit(restaurantId, { ...(row as Narrow & typeof row), taken: taken.get(row.id) ?? 0 })))
  return rows.map((row) => row && guestEvent(row, now)).filter((event) => event !== null)
}

/** The next events guests can see, soonest first. */
export async function getNextEvents(restaurantId: string, count: number): Promise<GuestEvent[]> {
  // Some of today's may have started already.
  return (await visibleEvents(restaurantId, { limit: count + 10 })).slice(0, count)
}

/** Restaurant events guests can see between two dates: the table booking page shows them instead of tables. */
export const getRestaurantEvents = (restaurantId: string, from: string, until: string) => visibleEvents(restaurantId, { kind: 'restaurant', from, until })

/** One event of this restaurant as it is right now, for bookableEvent(). */
export async function getBookableRow(restaurantId: string, eventId: string): Promise<BookableRow | null> {
  const supabase = createAdminSupabaseClient()
  const [event, totals] = await Promise.all([
    supabase
      .from('events')
      .select(`${COLUMNS}, waiting_list, courses, arrival_times, payment_days, pictures, min_places, max_places` as const)
      .eq('restaurant_id', restaurantId)
      .eq('id', eventId)
      .maybeSingle(),
    supabase.from('event_totals').select('taken').eq('event_id', eventId).maybeSingle(),
  ])
  const error = event.error ?? totals.error
  if (error) console.error('[getBookableRow]', error)
  if (error || !event.data) return null
  return underDayLimit(restaurantId, { ...(event.data as Narrow & typeof event.data), taken: totals.data?.taken ?? 0 })
}
