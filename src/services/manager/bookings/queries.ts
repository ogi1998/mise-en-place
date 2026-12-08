import type { SupabaseClient } from '@supabase/supabase-js'
import { today } from '@/lib/dates'
import { STAFF_BOOKING_COLUMNS, type BookingListItem, type BookingRequest } from './types'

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

/** Every unanswered online request from today on, the earliest visit first. null when it couldn't be loaded. */
export async function getOpenRequests(supabase: SupabaseClient, restaurantId: string): Promise<BookingRequest[] | null> {
  const { data, error } = await supabase
    .from('bookings')
    .select(`${STAFF_BOOKING_COLUMNS}, booking_date, created_at`)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'requested')
    .eq('source', 'online')
    .gte('booking_date', today())
    .order('start_time')
    .order('created_at')

  if (error) console.error('[getOpenRequests]', error)
  return data as unknown as BookingRequest[] | null
}
