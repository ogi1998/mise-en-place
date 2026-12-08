import type { SupabaseClient } from '@supabase/supabase-js'
import { guestsOf, HOLDS_PLACE } from '@/lib/bookings'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

/** The limit of one date: its own number, or the restaurant's standard when it has none. */
export type DayLimit = { date: string; standard: number; own: number | null }

export const limitOf = ({ standard, own }: Pick<DayLimit, 'standard' | 'own'>) => own ?? standard

/** null when it couldn't be loaded: never the standard by mistake, the date may be closed. */
export async function getGuestLimit(supabase: Client, restaurantId: string, date: string): Promise<DayLimit | null> {
  const [standard, own] = await Promise.all([
    supabase.from('restaurants').select('guest_limit').eq('id', restaurantId).maybeSingle(),
    supabase.from('guest_limits').select('guests').eq('restaurant_id', restaurantId).eq('date', date).maybeSingle(),
  ])
  const error = standard.error ?? own.error
  if (error) console.error('[getGuestLimit]', error)
  return error || !standard.data ? null : { date, standard: standard.data.guest_limit, own: own.data?.guests ?? null }
}

/** Guests who hold a place on a date, and the limit. */
export async function getDayGuests(supabase: Client, restaurantId: string, date: string): Promise<{ guests: number; limit: number } | null> {
  const [limit, bookings] = await Promise.all([
    getGuestLimit(supabase, restaurantId, date),
    supabase.from('bookings').select('status, party_size').eq('restaurant_id', restaurantId).eq('booking_date', date).in('status', HOLDS_PLACE),
  ])
  if (bookings.error) console.error('[getDayGuests]', bookings.error)
  return limit === null || !bookings.data ? null : { guests: guestsOf(bookings.data), limit: limitOf(limit) }
}

/** The standard, and every date from `from` on that has its own number. */
export type GuestLimits = { standard: number; days: Record<string, number | null> }

export async function getGuestLimits(supabase: Client, restaurantId: string, from: string): Promise<GuestLimits | null> {
  const [standard, days] = await Promise.all([
    supabase.from('restaurants').select('guest_limit').eq('id', restaurantId).maybeSingle(),
    supabase.from('guest_limits').select('date, guests').eq('restaurant_id', restaurantId).gte('date', from).order('date'),
  ])
  const error = standard.error ?? days.error
  if (error) console.error('[getGuestLimits]', error)
  if (!standard.data || !days.data) return null
  return { standard: standard.data.guest_limit, days: Object.fromEntries(days.data.map(({ date, guests }) => [date, guests])) }
}

// ─── Changes by staff ────────────────────────────────────────────────────────
// Both return a message when nothing was saved. RLS lets managers change only their own restaurant.

const NOT_SAVED = 'The guest limit was not saved. Please try again.'

export async function saveStandardLimit(supabase: Client, restaurantId: string, guests: number): Promise<string | null> {
  // .single() makes it an error when no row was changed, e.g. after the login ran out.
  const { error } = await supabase.from('restaurants').update({ guest_limit: guests }).eq('id', restaurantId).select('id').single()
  if (error) console.error('[saveStandardLimit]', error)
  return error ? NOT_SAVED : null
}

/** null = use the standard again. */
export async function saveDayLimit(supabase: Client, restaurantId: string, date: string, guests: number | null): Promise<string | null> {
  const { error } = guests === null
    ? await supabase.from('guest_limits').delete().eq('restaurant_id', restaurantId).eq('date', date)
    : await supabase.from('guest_limits').upsert({ restaurant_id: restaurantId, date, guests })
  if (error) console.error('[saveDayLimit]', error)
  return error ? NOT_SAVED : null
}
