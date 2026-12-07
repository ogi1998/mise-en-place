import type { SupabaseClient } from '@supabase/supabase-js'
import { LATEST_START, STANDARD_MINUTES } from '@/lib/bookings'
import { addDays, dayOfWeek, today } from '@/lib/dates'
import type { Database } from '@/types/supabase'
import { getDayGuests } from '@/services/bookings/guest-limit'
import { getBookingRules, getSpecialDay, getWeeklySchedule } from './queries'
import { closesTables, eventMinutes, generateRawSlots, timeToMinutes } from './utils'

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

  // 3. Get hours for the date
  const specialDay = await getSpecialDay(supabase, restaurantId, date)

  let openTime: string | null = null
  let closeTime: string | null = null
  let pauseFrom: string | null = null
  let pauseTo: string | null = null
  let slotInterval: number = 30

  if (specialDay) {
    if (specialDay.type === 'closed') {
      return { slots: [], closed: true }
    }
    openTime = specialDay.open_time
    closeTime = specialDay.close_time
    pauseFrom = specialDay.pause_from
    pauseTo = specialDay.pause_to
    slotInterval = specialDay.slot_interval ?? 30
  } else {
    const schedule = await getWeeklySchedule(supabase, serviceAreaId, dayOfWeek(date))
    if (!schedule || !schedule.is_open) {
      return { slots: [], closed: true }
    }
    openTime = schedule.open_time
    closeTime = schedule.close_time
    pauseFrom = schedule.pause_from
    pauseTo = schedule.pause_to
    slotInterval = schedule.slot_interval
  }

  if (!openTime || !closeTime) {
    return { slots: [] }
  }

  // 4. Generate raw slots
  const rawSlots = generateRawSlots({
    openTime,
    closeTime,
    pauseFrom,
    pauseTo,
    slotInterval,
    bookingBeforeClosing: rules.booking_before_closing,
    minTimeBeforeSlot: rules.min_time_before_slot,
    date,
  })

  if (rawSlots.length === 0) return { slots: [] }

  // 5. The whole party must fit under the guest limit. The database checks it again when the booking is saved.
  const day = await getDayGuests(supabase, restaurantId, date)
  if (!day || day.guests + partySize > day.limit) return { slots: [] }

  // 6. Restaurant events close table booking. Other kinds don't affect tables (#51); #59 shows the event instead.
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

  const availableSlots = rawSlots.filter(slot => {
    const slotStartMin = timeToMinutes(slot)
    const slotEndMin = slotStartMin + STANDARD_MINUTES
    return slotStartMin <= LATEST_START && !events.some(event => closesTables(event, slotStartMin, slotEndMin))
  })

  return { slots: availableSlots }
}
