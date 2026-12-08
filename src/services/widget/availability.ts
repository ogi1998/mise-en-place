import type { SupabaseClient } from '@supabase/supabase-js'
import { guestAreas } from '@/lib/areas'
import { LATEST_START, ONLINE_DAYS, ONLINE_MAX_PARTY, STANDARD_MINUTES, type AreaWish } from '@/lib/bookings'
import { addDays, minutesOfDay, today } from '@/lib/dates'
import { hoursOn, offeredTimes } from '@/lib/opening-hours'
import type { Database } from '@/types/supabase'
import { getDayGuests } from '@/services/bookings/guest-limit'
import { getOpeningHours } from '@/services/opening-hours'
import { getAreaSettings, getRooms } from '@/services/areas'
import { closesTables, eventMinutes, timeToMinutes } from './utils'

type Params = {
  restaurantId: string
  /** 'YYYY-MM-DD' */
  date: string
  partySize: number
}

/** `areas`: what guests can choose on this date; empty = they aren't asked. */
type Availability = { slots: string[]; areas: AreaWish[]; closed?: boolean }
const NOTHING: Availability = { slots: [], areas: [] }

/**
 * The times a party can book online on a date. The booking page shows exactly these, and the booking route
 * accepts nothing else. Needs the server-only client: it reads bookings, but returns only times.
 */
export async function getAvailableSlots(
  supabase: SupabaseClient<Database>,
  { restaurantId, date, partySize }: Params,
): Promise<Availability> {
  // 1. The limits for online booking
  const isInRange = date >= today() && date <= addDays(today(), ONLINE_DAYS) && partySize >= 1 && partySize <= ONLINE_MAX_PARTY
  if (!isInRange) return NOTHING

  // 2. An active restaurant, and whether guests choose Inside or Terrace on this date
  const [settings, rooms] = await Promise.all([getAreaSettings(supabase, restaurantId), getRooms(supabase, restaurantId)])
  if (!settings || !rooms) return NOTHING
  const areas = guestAreas(settings, rooms, date)

  // 3. The times of the day's opening hours
  const opening = await getOpeningHours(supabase, restaurantId, date)
  if (!opening) return NOTHING
  const { services } = hoursOn(date, opening.hours, opening.closedDates)
  if (!services.length) return { ...NOTHING, closed: true }
  const earliest = date === today() ? minutesOfDay() + 1 : 0
  const times = offeredTimes(services, opening.hours.slot_interval, earliest)
  if (times.length === 0) return NOTHING

  // 4. The whole party must fit under the guest limit. The database checks it again when the booking is saved.
  const day = await getDayGuests(supabase, restaurantId, date)
  if (!day || day.guests + partySize > day.limit) return NOTHING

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
    return NOTHING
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

  return { slots: availableSlots, areas }
}
