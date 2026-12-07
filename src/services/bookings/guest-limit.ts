import type { SupabaseClient } from '@supabase/supabase-js'
import { guestsOf, HOLDS_PLACE } from '@/lib/bookings'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

/** The most guests on a date: its own number, or the restaurant's standard. null when it couldn't be loaded. */
export async function getGuestLimit(supabase: Client, restaurantId: string, date: string): Promise<number | null> {
  const [standard, own] = await Promise.all([
    supabase.from('restaurants').select('guest_limit').eq('id', restaurantId).maybeSingle(),
    supabase.from('guest_limits').select('guests').eq('restaurant_id', restaurantId).eq('date', date).maybeSingle(),
  ])
  const error = standard.error ?? own.error
  if (error) console.error('[getGuestLimit]', error)
  // Never the standard by mistake: the date may be closed.
  return error ? null : own.data?.guests ?? standard.data?.guest_limit ?? null
}

/** Guests who hold a place on a date, and the limit. */
export async function getDayGuests(supabase: Client, restaurantId: string, date: string): Promise<{ guests: number; limit: number } | null> {
  const [limit, bookings] = await Promise.all([
    getGuestLimit(supabase, restaurantId, date),
    supabase.from('bookings').select('status, party_size').eq('restaurant_id', restaurantId).eq('booking_date', date).in('status', HOLDS_PLACE),
  ])
  if (bookings.error) console.error('[getDayGuests]', bookings.error)
  return limit === null || !bookings.data ? null : { guests: guestsOf(bookings.data), limit }
}
