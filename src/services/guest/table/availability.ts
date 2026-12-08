import 'server-only'
import { guestAreas } from '@/lib/areas'
import { LATEST_START, ONLINE_DAYS, ONLINE_MAX_PARTY, STANDARD_MINUTES, type AreaWish } from '@/lib/bookings'
import { addDays, minutesOfDay, today } from '@/lib/dates'
import { isModuleEnabled } from '@/lib/modules'
import { hoursOn, offeredTimes } from '@/lib/opening-hours'
import type { GuestPackage } from '@/lib/packages'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getRooms } from '@/services/areas'
import { getDayGuests } from '@/services/bookings/guest-limit'
import { getRestaurantEvents } from '@/services/guest/events/queries'
import type { GuestEvent } from '@/services/guest/events/view'
import { getOpeningHours } from '@/services/opening-hours'
import { getPackages } from './packages'
import { closesTables, eventMinutes, timeToMinutes } from './times'

export type Meal = { from: string; to: string; times: string[] }

export type Availability = {
  /** The services of the day with the times this party can book. */
  meals: Meal[]
  /** What guests choose on this date; empty = they aren't asked. */
  areas: AreaWish[]
  /** What guests can add to their table on this date, for every party size and time; see packagesFor(). */
  packages: GuestPackage[]
  /** Restaurant events of the date that guests can see; they are booked on their own page. */
  events: GuestEvent[]
  /** Why there are no times. `event`: a restaurant event takes them; a private one isn't in `events`. */
  reason: 'off' | 'closed' | 'full' | 'event' | 'none' | null
}

const nothing = (reason: Availability['reason'], events: GuestEvent[] = []): Availability => ({ meals: [], areas: [], packages: [], events, reason })

/**
 * The times a party can book online on a date. The booking page shows exactly these, and the booking route accepts
 * nothing else. Guests have no access to these tables; this returns only times. null = it couldn't be loaded.
 */
export async function getAvailability(restaurantId: string, date: string, partySize: number): Promise<Availability | null> {
  const supabase = createAdminSupabaseClient()
  const isInRange = date >= today() && date <= addDays(today(), ONLINE_DAYS) && partySize >= 1 && partySize <= ONLINE_MAX_PARTY
  if (!isInRange) return nothing('none')

  const hasEvents = isModuleEnabled({ id: restaurantId }, 'events')
  const [settings, rooms, opening, day, events, shown, packages] = await Promise.all([
    supabase.from('restaurants').select(`table_booking_enabled, guests_choose_area, terrace_from, terrace_to, ${BUSINESS_COLUMNS}` as const).eq('id', restaurantId).eq('is_active', true).maybeSingle(),
    getRooms(supabase, restaurantId),
    getOpeningHours(supabase, restaurantId, date),
    getDayGuests(supabase, restaurantId, date),
    supabase.from('events').select('span, time_start, time_end').eq('restaurant_id', restaurantId).eq('date', date).eq('kind', 'restaurant').eq('status', 'published'),
    hasEvents ? getRestaurantEvents(restaurantId, date, date) : [],
    hasEvents ? getPackages(restaurantId, date) : [],
  ])
  if (settings.error || events.error || !rooms || !opening || (!day && settings.data)) {
    console.error('[getAvailability]', settings.error ?? events.error)
    return null
  }
  if (!settings.data?.table_booking_enabled || !day) return nothing('off')

  const { services } = hoursOn(date, opening.hours, opening.closedDates)
  // An event has its own hours, so it also takes place when the restaurant is closed.
  if (!services.length) return nothing(events.data.length ? 'event' : 'closed', shown)
  // The whole party must fit. The database checks it again when the booking is saved.
  if (day.guests + partySize > day.limit) return nothing('full', shown)

  const earliest = date === today() ? minutesOfDay() + 1 : 0
  const closing = events.data.flatMap(({ span, time_start, time_end }) => {
    const minutes = eventMinutes(time_start, time_end)
    return minutes ? [{ span, ...minutes }] : []
  })
  const isOpen = (time: string) => {
    const start = timeToMinutes(time)
    return start <= LATEST_START && !closing.some((event) => closesTables(event, start, start + STANDARD_MINUTES))
  }
  const seen = new Set<string>()
  const offered = services.map((service) => ({
    from: service.from,
    to: service.to,
    // One service may end as the next starts; the time belongs to the first.
    times: offeredTimes([service], opening.hours.slot_interval, earliest).filter((time) => !seen.has(time) && seen.add(time)),
  }))
  const meals = offered.map((meal) => ({ ...meal, times: meal.times.filter(isOpen) })).filter(({ times }) => times.length > 0)
  if (!meals.length) return nothing(offered.some(({ times }) => times.length > 0) && closing.length ? 'event' : 'none', shown)
  // Packages are paid by bank transfer; without bank details guests couldn't pay.
  return { meals, areas: guestAreas(settings.data, rooms, date), packages: getPayee(settings.data) ? packages : [], events: shown, reason: null }
}
