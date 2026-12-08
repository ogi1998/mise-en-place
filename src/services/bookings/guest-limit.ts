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

/** A restaurant event of a date with the guests who have a place there. */
export type EventOfDay = {
  id: string
  name: string
  signups: { id: string; name: string; places: number; /** 'HH:MM' */ arrival: string | null; isPaid: boolean }[]
}

/** Restaurant events of a date: their guests count towards the limit like table bookings. event_guests_on() in the database counts the same. */
export async function getEventGuests(supabase: Client, restaurantId: string, date: string): Promise<EventOfDay[] | null> {
  const { data, error } = await supabase
    .from('events')
    .select('id, name, time_start, event_signups(id, name, places, arrival_time, state, paid_at, payment_method)')
    .eq('restaurant_id', restaurantId)
    .eq('date', date)
    .eq('kind', 'restaurant')
    .neq('status', 'cancelled')
    .in('event_signups.state', ['held', 'confirmed'])
    .order('time_start')
  if (error) console.error('[getEventGuests]', error)
  return data && data.map(({ id, name, time_start, event_signups }) => ({
    id,
    name,
    signups: event_signups
      .map((signup) => ({
        id: signup.id, name: signup.name, places: signup.places, arrival: (signup.arrival_time ?? time_start)?.slice(0, 5) ?? null,
        isPaid: !!signup.paid_at || signup.payment_method !== 'bank_transfer',
      }))
      .sort((a, b) => (a.arrival ?? '').localeCompare(b.arrival ?? '') || a.name.localeCompare(b.name)),
  }))
}

export const eventGuests = (events: EventOfDay[]) => events.flatMap(({ signups }) => signups).reduce((sum, { places }) => sum + places, 0)

/** Guests who hold a place on a date, at tables and at restaurant events, and the limit. */
export async function getDayGuests(supabase: Client, restaurantId: string, date: string): Promise<{ guests: number; limit: number } | null> {
  const [limit, events, bookings] = await Promise.all([
    getGuestLimit(supabase, restaurantId, date),
    getEventGuests(supabase, restaurantId, date),
    supabase.from('bookings').select('status, party_size').eq('restaurant_id', restaurantId).eq('booking_date', date).in('status', HOLDS_PLACE),
  ])
  if (bookings.error) console.error('[getDayGuests]', bookings.error)
  return !limit || !events || !bookings.data ? null : { guests: guestsOf(bookings.data) + eventGuests(events), limit: limitOf(limit) }
}

/** The standard, and every date from `from` on that has its own number. */
export type GuestLimits = { standard: number; days: Record<string, number | null> }

export const limitOn = ({ standard, days }: GuestLimits, date: string | null) => (date ? days[date] : null) ?? standard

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
