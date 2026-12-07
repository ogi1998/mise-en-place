import type { SupabaseClient } from '@supabase/supabase-js'
import { HOLDS_PLACE } from '@/lib/bookings'
import { monthRange } from '@/lib/dates'

export type DayCount = { bookings: number; covers: number }

export async function getMonthEventDates(
  supabase: SupabaseClient,
  restaurantId: string,
  year: number,
  month: number
): Promise<string[]> {
  const { from, to } = monthRange(year, month)

  const { data } = await supabase
    .from('events')
    .select('date')
    .eq('restaurant_id', restaurantId)
    .eq('status', 'published')
    .gte('date', from)
    .lte('date', to)

  return (data ?? []).map(r => r.date as string)
}

export async function getMonthBookingCounts(
  supabase: SupabaseClient,
  restaurantId: string,
  year: number,
  month: number
): Promise<Record<string, DayCount>> {
  const { from, to } = monthRange(year, month)

  const { data } = await supabase
    .from('bookings')
    .select('booking_date, party_size')
    .eq('restaurant_id', restaurantId)
    .gte('booking_date', from)
    .lte('booking_date', to)
    .in('status', HOLDS_PLACE)

  const result: Record<string, DayCount> = {}
  for (const row of data ?? []) {
    if (!result[row.booking_date]) result[row.booking_date] = { bookings: 0, covers: 0 }
    result[row.booking_date].bookings++
    result[row.booking_date].covers += row.party_size
  }
  return result
}
