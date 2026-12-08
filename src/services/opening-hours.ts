import type { SupabaseClient } from '@supabase/supabase-js'
import { hoursOn, STARTING_HOURS, type ClosedDate, type DayHours, type OpeningHours } from '@/lib/opening-hours'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

export type RestaurantHours = {
  hours: OpeningHours
  /** false = the starting hours; nobody has saved them yet. */
  isSaved: boolean
  /** From the asked date on. */
  closedDates: ClosedDate[]
}

/**
 * The opening hours and the closed dates that end on `from` or later. null when they couldn't be loaded: never the starting
 * hours by mistake. Guests have no access, so guest pages and routes need the server-only client.
 */
export async function getOpeningHours(supabase: Client, restaurantId: string, from: string): Promise<RestaurantHours | null> {
  const [hours, closedDates] = await Promise.all([
    supabase.from('opening_hours').select('summer_from, summer_to, slot_interval, summer, rest, holidays').eq('restaurant_id', restaurantId).maybeSingle(),
    supabase.from('closed_dates').select('id, date_from, date_to, reason').eq('restaurant_id', restaurantId).gte('date_to', from).order('date_from'),
  ])
  const error = hours.error ?? closedDates.error
  if (error) console.error('[getOpeningHours]', error)
  if (error || !closedDates.data) return null
  // Only the server writes it, checked with openingHoursSchema.
  return { hours: (hours.data as OpeningHours | null) ?? STARTING_HOURS, isSaved: !!hours.data, closedDates: closedDates.data }
}

/** The hours of one date; null when they couldn't be loaded. */
export async function getDayHours(supabase: Client, restaurantId: string, date: string): Promise<DayHours | null> {
  const opening = await getOpeningHours(supabase, restaurantId, date)
  return opening && hoursOn(date, opening.hours, opening.closedDates)
}

// ─── Closed dates, changed by staff ──────────────────────────────────────────
// RLS lets managers change only their own restaurant.

const NOT_SAVED = 'Not saved. Please try again.'

export async function addClosedDate(supabase: Client, restaurantId: string, closed: Omit<ClosedDate, 'id'>): Promise<{ data: ClosedDate; error: null } | { data: null; error: string }> {
  const { data, error } = await supabase.from('closed_dates').insert({ ...closed, restaurant_id: restaurantId }).select('id, date_from, date_to, reason').single()
  if (data) return { data, error: null }
  console.error('[addClosedDate]', error)
  return { data: null, error: NOT_SAVED }
}

export async function removeClosedDate(supabase: Client, id: string): Promise<string | null> {
  const { error } = await supabase.from('closed_dates').delete().eq('id', id)
  if (error) console.error('[removeClosedDate]', error)
  return error ? NOT_SAVED : null
}
