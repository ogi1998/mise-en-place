import type { SupabaseClient } from '@supabase/supabase-js'
import { STAFF_BOOKING_COLUMNS, type BookingListItem } from './types'

export async function getBookingsForDate(
  supabase: SupabaseClient,
  restaurantId: string,
  date: string
): Promise<BookingListItem[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(`${STAFF_BOOKING_COLUMNS}, source, booking_date, service_areas(id, name)`)
    .eq('restaurant_id', restaurantId)
    .eq('booking_date', date)
    .order('start_time')

  if (error) console.error('[getBookingsForDate]', error)
  return (data ?? []) as unknown as BookingListItem[]
}
