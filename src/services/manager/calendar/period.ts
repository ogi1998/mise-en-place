import { dayFill, guestsOf, type AreaWish } from '@/lib/bookings'
import { addDays, addMonths, dayOfWeek, daysInMonth } from '@/lib/dates'
import { limitOn, type GuestLimits } from '@/services/bookings/guest-limit'
import type { DayArea } from '@/services/manager/timetable/day'

/** The rules of the Calendar (#78): which days a view shows, and what a day says. */

export const VIEWS = ['month', '2w', 'week'] as const
export type View = (typeof VIEWS)[number]
export const VIEW_LABELS: Record<View, string> = { month: 'Month', '2w': '2 weeks', week: 'Week' }
/** For the Previous and Next buttons. */
export const VIEW_UNITS: Record<View, string> = { month: 'month', '2w': '2 weeks', week: 'week' }

export const isView = (value: unknown): value is View => VIEWS.includes(value as View)

/** A booking as the Calendar needs it: only those that count as guests. */
export type CalendarBooking = {
  id: string
  booking_date: string
  start_time: string
  party_size: number
  status: string
  area_wish: AreaWish | null
  service_area_id: string | null
  erased_at: string | null
  guests: { first_name: string; last_name: string } | null
}

/** What was loaded for the days shown; null for what couldn't be. */
export type Period = {
  view: View
  from: string
  to: string
  /** Every day of the grid */
  days: string[]
  /** 'YYYY-MM' in the month view: days of other months are only shown. */
  month: string | null
  bookings: CalendarBooking[] | null
  limits: GuestLimits | null
  /** Guests of restaurant events, per date. */
  eventGuests: Record<string, number> | null
  closed: { date_from: string; date_to: string }[] | null
}

export const mondayOf = (date: string) => addDays(date, 1 - dayOfWeek(date))

/** The days a view shows around `date`: whole weeks, Monday first. A month also tells which days belong to it. */
export function daysOf(view: View, date: string): { from: string; to: string; days: string[]; month: string | null } {
  let from: string
  let count: number
  if (view === 'month') {
    const first = `${date.slice(0, 8)}01`
    const last = `${date.slice(0, 8)}${String(daysInMonth(Number(date.slice(0, 4)), Number(date.slice(5, 7)))).padStart(2, '0')}`
    from = mondayOf(first)
    count = Math.round((Date.parse(addDays(last, 7 - dayOfWeek(last))) - Date.parse(from)) / 864e5) + 1
  } else {
    from = mondayOf(date)
    count = view === '2w' ? 14 : 7
  }
  const days = Array.from({ length: count }, (_, index) => addDays(from, index))
  return { from, to: days[days.length - 1], days, month: view === 'month' ? date.slice(0, 7) : null }
}

/** The date Previous or Next goes to: a month, two weeks or a week on. */
export const shifted = (view: View, date: string, direction: 1 | -1) =>
  view === 'month' ? addMonths(date, direction) : addDays(date, direction * (view === '2w' ? 14 : 7))

export const isClosedOn = (closed: Period['closed'], date: string) => !!closed?.some(({ date_from, date_to }) => date_from <= date && date <= date_to)

export type DayCell = {
  /** Guests in the areas shown, and at restaurant events */
  booked: number
  /** Every guest of the day, also at restaurant events: what Full is about. */
  total: number
  max: number
  /** The day has its own max. */
  hasOwnMax: boolean
  /** 'Full', 'Full +4', or null */
  full: string | null
  tone: 'ok' | 'wait' | 'risk'
  /** In the areas shown, by time */
  bookings: CalendarBooking[]
}

/**
 * One day of the grid. Area buttons change the counts and the list, never the max or Full: the limit is for the whole
 * day, as the database counts it. Guests of restaurant events have no area, so they always count.
 */
export function dayCell(period: Period, date: string, areas: DayArea[], areaOf: (booking: CalendarBooking) => DayArea): DayCell {
  const all = (period.bookings ?? []).filter(({ booking_date }) => booking_date === date)
  const shown = all.filter((booking) => areas.includes(areaOf(booking))).sort((a, b) => a.start_time.localeCompare(b.start_time))
  const atEvents = period.eventGuests?.[date] ?? 0
  const total = guestsOf(all) + atEvents
  const max = period.limits ? limitOn(period.limits, date) : 0
  const isFull = max > 0 ? total >= max : total > 0
  const booked = guestsOf(shown) + atEvents
  return {
    booked,
    total,
    max,
    hasOwnMax: period.limits?.days[date] != null,
    full: !isFull ? null : total > max ? `Full +${total - max}` : 'Full',
    tone: isFull ? 'risk' : max > 0 ? dayFill(booked, max).tone : 'ok',
    bookings: shown,
  }
}

/** Guests per area in the days that belong to the period (a month: only its own days). */
export function areaGuests(period: Period, days: string[], areaOf: (booking: CalendarBooking) => DayArea): Record<DayArea, number> {
  const counted = new Set(days)
  const sums: Record<DayArea, number> = { inside: 0, terrace: 0, any: 0 }
  for (const booking of period.bookings ?? []) {
    if (counted.has(booking.booking_date)) sums[areaOf(booking)] += booking.party_size
  }
  return sums
}
