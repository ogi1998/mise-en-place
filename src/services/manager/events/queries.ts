import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { today } from '@/lib/dates'
import type { Event, EventRecord, EventWithTotals } from './types'

const SELECT = 'id, restaurant_id, name, date, time_start, time_end, capacity, is_public, signups_closed, closes_hours, price_cents, weekdays, valid_from, valid_until, daily_limit, people_per_package, waiting_list, courses, notes, arrival_times, payment_days, kind, status, price_mode'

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

/** One event with its places; null when it isn't this restaurant's or could not be loaded. */
export async function getEvent(supabase: Client, restaurantId: string, id: string): Promise<EventRecord | null> {
  const [event, totals] = await Promise.all([
    supabase.from('events').select('*').eq('restaurant_id', restaurantId).eq('id', id).maybeSingle(),
    supabase.from('event_totals').select('taken, waiting, paid_cents, unpaid_cents').eq('event_id', id).maybeSingle(),
  ])
  const error = event.error ?? totals.error
  if (error) console.error('[getEvent]', error)
  if (error || !event.data) return null
  const { taken, waiting, paid_cents, unpaid_cents } = totals.data ?? {}
  return { ...event.data, taken: taken ?? 0, waiting: waiting ?? 0, paid_cents: paid_cents ?? 0, unpaid_cents: unpaid_cents ?? 0 } as EventRecord
}

/** Days from today on that have an event, with the names; for the dots in the calendar. */
export async function getEventDays(supabase: Client, restaurantId: string, exceptId?: string): Promise<Record<string, string[]>> {
  const { data } = await supabase.from('events').select('id, name, date').eq('restaurant_id', restaurantId).neq('status', 'cancelled').gte('date', today())
  const days: Record<string, string[]> = {}
  for (const { id, name, date } of data ?? []) if (date && id !== exceptId) (days[date] ??= []).push(name)
  return days
}

export const EVENT_CHANGED = 'Someone else changed this event in the meantime. Reload the page and make your changes again.'

/** What went wrong, for staff; the real error goes to the log. */
export function eventErrorMessage(error: PostgrestError): string {
  if (error.message === 'capacity_below_taken') return 'More places are already taken. Choose a higher number.'
  if (error.message === 'event_has_signups') return 'Guests have signed up or booked it, so the kind and free or paid can’t change.'
  if (error.message === 'event_cancelled') return 'This event is already cancelled.'
  if (error.message === 'event_full') return 'There are not enough free places.'
  if (error.message === 'day_full') return 'The guest limit of this day is reached, table bookings included. You can raise it in Settings › Guest limit.'
  if (error.code === '23503') return 'Guests have signed up or booked it, so it can’t be deleted.'
  console.error('[events]', error)
  return 'That did not work. Please try again.'
}
