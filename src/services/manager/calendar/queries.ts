import type { SupabaseClient } from '@supabase/supabase-js'
import { HOLDS_PLACE } from '@/lib/bookings'
import type { Database } from '@/types/supabase'
import { daysOf, type CalendarBooking, type Period, type View } from './period'

type Client = SupabaseClient<Database>

const COLUMNS = 'id, booking_date, start_time, party_size, status, area_wish, service_area_id, erased_at, guests(first_name, last_name)'
/** The API gives at most this many rows at a time. */
const PAGE = 1000

/** Bookings that count as guests, page by page: a busy month has more than one page. */
async function bookingsBetween(supabase: Client, restaurantId: string, from: string, to: string): Promise<CalendarBooking[] | null> {
  const rows: CalendarBooking[] = []
  for (let start = 0; ; start += PAGE) {
    const { data, error } = await supabase
      .from('bookings')
      .select(COLUMNS)
      .eq('restaurant_id', restaurantId)
      .gte('booking_date', from)
      .lte('booking_date', to)
      .in('status', HOLDS_PLACE)
      .order('booking_date')
      .order('start_time')
      .order('id')
      .range(start, start + PAGE - 1)
    if (error) {
      console.error('[getPeriod bookings]', error)
      return null
    }
    rows.push(...(data as CalendarBooking[]))
    if (data.length < PAGE) return rows
  }
}

/** Guests of restaurant events per date; event_guests_on() in the database counts the same. */
async function eventGuestsBetween(supabase: Client, restaurantId: string, from: string, to: string): Promise<Record<string, number> | null> {
  const { data, error } = await supabase
    .from('events')
    .select('date, event_signups(places)')
    .eq('restaurant_id', restaurantId)
    .eq('kind', 'restaurant')
    .neq('status', 'cancelled')
    .gte('date', from)
    .lte('date', to)
    .in('event_signups.state', ['held', 'confirmed'])
  if (error) console.error('[getPeriod events]', error)
  if (!data) return null
  const sums: Record<string, number> = {}
  for (const { date, event_signups } of data) {
    if (date) sums[date] = (sums[date] ?? 0) + event_signups.reduce((sum, { places }) => sum + places, 0)
  }
  return sums
}

/** Everything the Calendar shows for a view around `date`. */
export async function getPeriod(supabase: Client, restaurantId: string, view: View, date: string): Promise<Period> {
  const { from, to, days, month } = daysOf(view, date)
  const [bookings, standard, own, eventGuests, closed] = await Promise.all([
    bookingsBetween(supabase, restaurantId, from, to),
    supabase.from('restaurants').select('guest_limit').eq('id', restaurantId).maybeSingle(),
    supabase.from('guest_limits').select('date, guests').eq('restaurant_id', restaurantId).gte('date', from).lte('date', to),
    eventGuestsBetween(supabase, restaurantId, from, to),
    supabase.from('closed_dates').select('date_from, date_to').eq('restaurant_id', restaurantId).lte('date_from', to).gte('date_to', from),
  ])
  const error = standard.error ?? own.error ?? closed.error
  if (error) console.error('[getPeriod]', error)
  return {
    view,
    from,
    to,
    days,
    month,
    bookings,
    limits: standard.data && own.data ? { standard: standard.data.guest_limit, days: Object.fromEntries(own.data.map(({ date: day, guests }) => [day, guests])) } : null,
    eventGuests,
    closed: closed.data,
  }
}
