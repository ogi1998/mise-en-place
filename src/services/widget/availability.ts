import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, dayOfWeek, instantAtMinutes, today } from '@/lib/dates'
import type { Database } from '@/types/supabase'
import { getBookingRules, getExistingBookings, getSpecialDay, getTablesForArea, getWeeklySchedule } from './queries'
import { eventMinutes, generateRawSlots, getBookingWindows, isTableFree, timeToMinutes } from './utils'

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

  // 5. Check table availability
  const tables = await getTablesForArea(supabase, serviceAreaId, partySize)
  if (tables.length === 0) return { slots: [] }

  const existingBookings = await getExistingBookings(supabase, serviceAreaId, date)

  // Build a map of tableId → booking windows
  const bookingsByTable: Record<string, { startMin: number; endMin: number }[]> = {}
  for (const booking of existingBookings) {
    const windows = getBookingWindows([booking], rules.buffer_time)
    for (const bt of booking.booking_tables) {
      if (!bookingsByTable[bt.table_id]) bookingsByTable[bt.table_id] = []
      bookingsByTable[bt.table_id].push(...windows)
    }
  }

  // 6. Restaurant events of this date and how full they are. Other kinds don't affect tables (#51).
  const { data: eventRows } = await supabase
    .from('events')
    .select('id, time_start, time_end, capacity, locked_area_ids')
    .eq('restaurant_id', restaurantId)
    .eq('date', date)
    .eq('kind', 'restaurant')
    .eq('status', 'published')
  const dayEvents = (eventRows ?? []).flatMap((event) => {
    const minutes = eventMinutes(event.time_start, event.time_end)
    return minutes ? [{ ...event, ...minutes }] : []
  })

  const eventCapacityUsed: Record<string, number> = {}
  for (const event of dayEvents) {
    if (event.capacity === null) continue
    const { data: overlapping } = await supabase
      .from('bookings')
      .select('party_size')
      .eq('restaurant_id', restaurantId)
      .eq('booking_date', date)
      .not('status', 'in', '("cancelled","no_show")')
      .lt('start_time', instantAtMinutes(date, event.endMin).toISOString())
      .gt('end_time', instantAtMinutes(date, event.startMin).toISOString())
    eventCapacityUsed[event.id] = (overlapping ?? []).reduce(
      (sum: number, b: { party_size: number }) => sum + b.party_size,
      0,
    )
  }

  // For each slot check table availability + event constraints
  const availableSlots = rawSlots.filter(slot => {
    const slotStartMin = timeToMinutes(slot)
    const slotEndMin = slotStartMin + rules.booking_duration

    if (!tables.some(table => isTableFree(table.id, slotStartMin, slotEndMin, bookingsByTable))) {
      return false
    }

    for (const event of dayEvents) {
      if (slotStartMin >= event.endMin || slotEndMin <= event.startMin) continue

      if ((event.locked_area_ids ?? []).includes(serviceAreaId)) return false

      if (event.capacity !== null) {
        const used = eventCapacityUsed[event.id] ?? 0
        if (used + partySize > event.capacity) return false
      }
    }

    return true
  })

  return { slots: availableSlots }
}
