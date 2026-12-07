import 'server-only'
import { today } from '@/lib/dates'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import type { Event } from '@/services/manager/events/types'
import { guestEvent, type GuestEvent } from './view'

const COLUMNS = 'id, kind, status, name, texts, date, time_start, time_end, valid_until, capacity, signups_closed, closes_hours, is_public, price_mode, price_cents'

/**
 * The next events guests can see, soonest first. Uses the secret key, because the number of places taken comes from
 * signups, which the public can't read; guestEvent() lets only public facts out.
 */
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
    .map((row) => guestEvent({ ...(row as Pick<Event, 'kind' | 'status' | 'price_mode'> & typeof row), taken: taken.get(row.id) ?? 0 }, now))
    .filter((event) => event !== null)
    .slice(0, count)
}
