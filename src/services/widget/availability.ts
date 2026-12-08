import type { SupabaseClient } from '@supabase/supabase-js'
import { LATEST_START, STANDARD_MINUTES } from '@/lib/bookings'
import { addDays, minutesOfDay, today } from '@/lib/dates'
import { hoursOn, offeredTimes } from '@/lib/opening-hours'
import type { Database } from '@/types/supabase'
import { getDayGuests } from '@/services/bookings/guest-limit'
import { getOpeningHours } from '@/services/opening-hours'
import { getBookingRules } from './queries'
import { closesTables, eventMinutes, timeToMinutes } from './utils'

type Params = {
  restaurantId: string
  serviceAreaId: string
  /** 'YYYY-MM-DD' */
  date: string
  partySize: number
}

/**
 * The times a party can book online on a date. The booking page shows exactly these, and the booking route
 * accepts nothing else. Needs the server-only client: it reads bookings, but returns only times.
 */
export async function getAvailableSlots(
  supabase: SupabaseClient<Database>,
  { restaurantId, serviceAreaId, date, partySize }: Params,
): Promise<{ slots: string[]; closed?: boolean }> {
  // 1. Check future booking window
  const rules = await getBookingRules(supabase, serviceAreaId)
  if (!rules) return { slots: [] }

  if (date < today() || date > addDays(today(), rules.future_booking_window)) {
    return { slots: [] }
  }

  // 2. Check party size bounds
  if (partySize < rules.min_guests || partySize > rules.max_guests_online) {
    return { slots: [] }
  }

  // 3. The times of the day's opening hours
  const opening = await getOpeningHours(supabase, restaurantId, date)
  if (!opening) return { slots: [] }
  const { services } = hoursOn(date, opening.hours, opening.closedDates)
  if (!services.length) return { slots: [], closed: true }
  const earliest = date === today() ? minutesOfDay() + rules.min_time_before_slot : 0
  const times = offeredTimes(services, opening.hours.slot_interval, earliest)
  if (times.length === 0) return { slots: [] }

  // 4. The whole party must fit under the guest limit. The database checks it again when the booking is saved.
  const day = await getDayGuests(supabase, restaurantId, date)
  if (!day || day.guests + partySize > day.limit) return { slots: [] }

  // 5. Restaurant events close table booking. Other kinds don't affect tables (#51); #59 shows the event instead.
  const { data: eventRows, error: eventsError } = await supabase
    .from('events')
    .select('span, time_start, time_end')
    .eq('restaurant_id', restaurantId)
    .eq('date', date)
    .eq('kind', 'restaurant')
    .eq('status', 'published')
  if (eventsError) {
    console.error('[getAvailableSlots] events:', eventsError)
    return { slots: [] }
  }
  const events = eventRows.flatMap(({ span, time_start, time_end }) => {
    const minutes = eventMinutes(time_start, time_end)
    return minutes ? [{ span, ...minutes }] : []
  })

  const availableSlots = times.filter(slot => {
    const slotStartMin = timeToMinutes(slot)
    const slotEndMin = slotStartMin + STANDARD_MINUTES
    return slotStartMin <= LATEST_START && !events.some(event => closesTables(event, slotStartMin, slotEndMin))
  })

  return { slots: availableSlots }
}
