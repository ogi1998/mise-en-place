import 'server-only'
import { today } from '@/lib/dates'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import type { Event } from '@/services/manager/events/types'
import type { BookableRow } from './booking'
import { guestEvent, type GuestEvent } from './view'

/**
 * These use the secret key, because the number of places taken comes from signups, which the public can't read. What
 * reaches a page must go through guestEvent() or bookableEvent(), which let only public facts out.
 */
const COLUMNS = 'id, kind, status, name, texts, date, time_start, time_end, valid_until, capacity, signups_closed, closes_hours, is_public, price_mode, price_cents'

type Narrow = Pick<Event, 'kind' | 'status' | 'price_mode'>

/** The next events guests can see, soonest first. */
export async function getNextEvents(restaurantId: string, count: number): Promise<GuestEvent[]> {
  const supabase = createAdminSupabaseClient()
  const { data, error } = await supabase
    .from('events')
    .select(COLUMNS)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'published')
    .eq('is_public', true)
    .neq('kind', 'package')
    .gte('date', today())
    .order('date')
    .order('time_start')
    // Some of today's may have started already.
    .limit(count + 10)
  if (error) {
    console.error('[getNextEvents]', error)
    return []
  }

  const { data: totals, error: totalsError } = await supabase.from('event_totals').select('event_id, taken').in('event_id', data.map((event) => event.id))
  if (totalsError) {
    console.error('[getNextEvents] totals', totalsError)
    return []
  }
  const taken = new Map(totals.map((row) => [row.event_id, row.taken ?? 0]))
  const now = new Date()
  return data
    .map((row) => guestEvent({ ...(row as Narrow & typeof row), taken: taken.get(row.id) ?? 0 }, now))
    .filter((event) => event !== null)
    .slice(0, count)
}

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
  return { ...(event.data as Narrow & typeof event.data), taken: totals.data?.taken ?? 0 }
}
