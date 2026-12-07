import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import type { Event, EventFormPayload, EventWithTotals } from './types'

const SELECT = 'id, restaurant_id, name, cover_image, date, time_start, time_end, capacity, is_public, locked_area_ids, signups_closed, closes_hours, price_cents, weekdays, valid_from, valid_until, daily_limit, kind, status, price_mode'

type Client = SupabaseClient<Database>

/** Every event with its places; null when they could not be loaded. */
export async function getEvents(supabase: Client, restaurantId: string): Promise<EventWithTotals[] | null> {
  const [events, totals] = await Promise.all([
    supabase.from('events').select(SELECT).eq('restaurant_id', restaurantId),
    supabase.from('event_totals').select('event_id, taken, waiting, paid_cents, unpaid_cents').eq('restaurant_id', restaurantId),
  ])
  const error = events.error ?? totals.error
  if (error) {
    console.error('[getEvents]', error)
    return null
  }

  const byEvent = new Map(totals.data?.map((row) => [row.event_id, row]))
  return (events.data as Event[]).map((event) => {
    const row = byEvent.get(event.id)
    return { ...event, taken: row?.taken ?? 0, waiting: row?.waiting ?? 0, paid_cents: row?.paid_cents ?? 0, unpaid_cents: row?.unpaid_cents ?? 0 }
  })
}

export async function getEventsForDate(supabase: Client, restaurantId: string, date: string): Promise<Event[]> {
  const { data } = await supabase
    .from('events')
    .select(SELECT)
    .eq('restaurant_id', restaurantId)
    .eq('date', date)
    .eq('status', 'published')
    .order('time_start', { ascending: true })

  return (data ?? []) as Event[]
}

function errorMessage(error: PostgrestError | null): string | null {
  if (!error) return null
  if (error.message === 'capacity_below_taken') return 'More places are already taken. Choose a higher number.'
  if (error.code === '23503') return 'This event has signups, so it can’t be deleted.'
  console.error('[events]', error)
  return 'That did not work. Please try again.'
}

export async function createEvent(supabase: Client, restaurantId: string, payload: EventFormPayload): Promise<{ error: string | null }> {
  const { error } = await supabase.from('events').insert({ ...payload, restaurant_id: restaurantId })
  return { error: errorMessage(error) }
}

export async function updateEvent(supabase: Client, id: string, payload: EventFormPayload): Promise<{ error: string | null }> {
  const { error } = await supabase.from('events').update(payload).eq('id', id)
  return { error: errorMessage(error) }
}

export async function deleteEvent(supabase: Client, id: string): Promise<{ error: string | null }> {
  const { error } = await supabase.from('events').delete().eq('id', id)
  return { error: errorMessage(error) }
}
