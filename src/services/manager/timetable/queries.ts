import type { SupabaseClient } from '@supabase/supabase-js'
import type { DayHours } from '@/lib/opening-hours'
import { getRooms } from '@/services/areas'
import { getEventGuests, getGuestLimit, type DayLimit, type EventOfDay } from '@/services/bookings/guest-limit'
import { STAFF_BOOKING_COLUMNS } from '@/services/manager/bookings/types'
import { getEventsForDate } from '@/services/manager/events/queries'
import type { Event } from '@/services/manager/events/types'
import { getDayHours } from '@/services/opening-hours'
import type { TimetableArea, TimetableBooking } from './types'

/** The open rooms; all of them when everything is closed. Used by the hidden floor plan. */
export async function getTimetableAreas(supabase: SupabaseClient, restaurantId: string): Promise<TimetableArea[]> {
  const rooms = (await getRooms(supabase, restaurantId)) ?? []
  const open = rooms.filter((room) => room.is_active)
  return open.length ? open : rooms
}

/** Everything the Timetable shows of a date. null = that part couldn't be loaded, never "nothing there". */
export type Day = {
  date: string
  /** All of them, also cancelled, declined and no-show */
  bookings: TimetableBooking[] | null
  limit: DayLimit | null
  hours: DayHours | null
  /** Restaurant events with their guests */
  eventGuests: EventOfDay[] | null
  /** All published events of the date, to name them */
  events: Pick<Event, 'id' | 'name' | 'time_start' | 'time_end'>[]
  isIncomplete: boolean
}

export async function getDay(supabase: SupabaseClient, restaurantId: string, date: string): Promise<Day> {
  const [{ data, error }, limit, hours, eventGuests, events] = await Promise.all([
    supabase.from('bookings').select(`${STAFF_BOOKING_COLUMNS}, guest_id, service_area_id`).eq('restaurant_id', restaurantId).eq('booking_date', date).order('start_time'),
    getGuestLimit(supabase, restaurantId, date),
    getDayHours(supabase, restaurantId, date),
    getEventGuests(supabase, restaurantId, date),
    getEventsForDate(supabase, restaurantId, date),
  ])
  if (error) console.error('[getDay]', error)
  const bookings = data as unknown as TimetableBooking[] | null
  return { date, bookings, limit, hours, eventGuests, events: events.map(({ id, name, time_start, time_end }) => ({ id, name, time_start, time_end })), isIncomplete: !bookings || !limit || !hours || !eventGuests }
}
