import { holdsPlace, LAST_MINUTE, LATEST_START, type AreaWish } from '@/lib/bookings'
import { minutesOfDay } from '@/lib/dates'
import { lastBooking, serviceName, type DayHours, type Service } from '@/lib/opening-hours'
import type { TimetableBooking } from './types'
import { timeToMinutes } from './utils'

/** What the timeline shows and counts (#75). Times are minutes since midnight on the Ljubljana clock. */

export type Range = { from: number; to: number }
export const STEP = 15
export const ZOOMS = [{ label: 'Fit', factor: 1 }, { label: '1.5×', factor: 1.5 }, { label: '2×', factor: 2 }] as const

type Times = Pick<TimetableBooking, 'start_time' | 'end_time'>
export const startOf = (booking: Times) => minutesOfDay(booking.start_time)
/** Counted from the start, so a day with a clock change keeps the length. */
export const endOf = (booking: Times) => startOf(booking) + (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000

/** 16:00–23:00, extended to the opening hours and the bookings shown, in whole hours from 06:00 to 24:00. */
export function gridRange(services: Service[], bookings: Times[]): Range {
  const from = Math.min(16 * 60, ...services.map((service) => timeToMinutes(service.from)), ...bookings.map(startOf))
  const to = Math.max(23 * 60, ...services.map((service) => timeToMinutes(service.to)), ...bookings.map(endOf))
  const hour = (value: number) => Math.min(24, Math.max(6, value)) * 60
  return { from: hour(Math.floor(from / 60)), to: hour(Math.ceil(to / 60)) }
}

/** Where a time is on the timeline, in percent of its width. */
export const positionOf = (minutes: number, { from, to }: Range) => ((Math.min(to, Math.max(from, minutes)) - from) / (to - from)) * 100

/** The time under a point of the timeline (0 to 1), in steps of 15 minutes; the latest is when a booking can still start. */
export const timeAt = (share: number, { from, to }: Range) => Math.min(LATEST_START - (LATEST_START % STEP), Math.max(from, Math.floor((from + share * (to - from)) / STEP) * STEP))

/**
 * Where a dragged booking would start: in steps of 15 minutes, inside the hours shown, with the same length and not past
 * 23:59. `by`: how far it was dragged, in minutes; less than half a step is no move.
 */
export function draggedStart(booking: Times, by: number, { from, to }: Range): number {
  const start = startOf(booking)
  if (Math.abs(by) < STEP / 2) return start
  const latest = Math.floor((Math.min(to, LAST_MINUTE) - (endOf(booking) - start)) / STEP) * STEP
  return Math.max(from, Math.min(latest, Math.round((start + by) / STEP) * STEP))
}

// ─── Areas ───────────────────────────────────────────────────────────────────

export const DAY_AREAS = ['inside', 'terrace', 'any'] as const
export type DayArea = (typeof DAY_AREAS)[number]
export const DAY_AREA_LABELS: Record<DayArea, string> = { inside: 'Inside', terrace: 'Terrace', any: 'No preference' }

type Placed = { area_wish: AreaWish | null; service_area_id: string | null }

/** What the guests asked for. Bookings from before #65 have a room instead. */
export function areaOf({ area_wish, service_area_id }: Placed, rooms: { id: string; is_indoor: boolean }[]): DayArea {
  const room = area_wish ? undefined : rooms.find(({ id }) => id === service_area_id)
  return area_wish ?? (room ? (room.is_indoor ? 'inside' : 'terrace') : 'any')
}

// ─── Lines and list ──────────────────────────────────────────────────────────

const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1)

/** The bookings on the timeline, one per line: by start, the longer one first. Cancelled, declined and no-show ones aren't drawn. */
export const drawnBookings = (bookings: TimetableBooking[]) =>
  bookings.filter(({ status }) => holdsPlace(status)).sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time) || Date.parse(b.end_time) - Date.parse(a.end_time) || byId(a, b))

/** At least 11 lines, and always 3 empty ones below to add a booking. */
export const lineCount = (drawn: number) => Math.max(11, drawn + 3)

/** The list beside the timeline: by time, those that don't count last. */
export const listedBookings = (bookings: TimetableBooking[]) =>
  [...bookings].sort((a, b) => Number(holdsPlace(b.status)) - Number(holdsPlace(a.status)) || Date.parse(a.start_time) - Date.parse(b.start_time) || byId(a, b))

/** The quarter of an hour with the most guests at the tables, in all areas; the first one when there are several. */
export function busiestAt(bookings: TimetableBooking[], { from, to }: Range): { at: number; guests: number } | null {
  const drawn = drawnBookings(bookings)
  let busiest: { at: number; guests: number } | null = null
  for (let at = from; at < to; at += STEP) {
    const guests = drawn.reduce((sum, booking) => sum + (startOf(booking) <= at && at < endOf(booking) ? booking.party_size : 0), 0)
    if (guests > (busiest?.guests ?? 0)) busiest = { at, guests }
  }
  return busiest
}

export const seatedGuests = (bookings: Pick<TimetableBooking, 'status' | 'party_size'>[]) => bookings.reduce((sum, { status, party_size }) => sum + (status === 'seated' ? party_size : 0), 0)

// ─── The day ─────────────────────────────────────────────────────────────────

/** Why the day is closed or different; null on a normal day. Staff can add bookings anyway. `time` writes 'HH:MM'. */
export function dayNote({ services, source, label }: DayHours, time: (value: string) => string): { text: string; isClosed: boolean } | null {
  const isClosed = services.length === 0
  if (source === 'closed_date') return { text: `Closed${label ? `: ${label}` : ''}`, isClosed: true }
  if (source === 'holiday') return { text: isClosed ? `Closed online: ${label}` : `Holiday hours · ${services.map(({ from, to }) => `${time(from)}–${time(to)}`).join(', ')}`, isClosed }
  return isClosed ? { text: 'Closed by the opening hours', isClosed } : null
}

/**
 * When a new booking starts (#76). Today: the next half hour, moved into the opening hours (before a service its opening,
 * after the last booking time that time). Other days: the opening of dinner, else of the first service, else 19:00.
 * `now`: minutes, only for today.
 */
export function suggestedStart(services: Service[], now: number | null): number {
  const sorted = [...services].sort((a, b) => a.from.localeCompare(b.from))
  if (now === null) {
    const service = sorted.find((one) => serviceName(one) === 'Dinner') ?? sorted[0]
    return service ? timeToMinutes(service.from) : 19 * 60
  }
  const next = Math.min(LATEST_START - (LATEST_START % 30), Math.ceil((now + 1) / 30) * 30)
  if (sorted.length === 0) return next
  for (const service of sorted) {
    const from = timeToMinutes(service.from), last = timeToMinutes(lastBooking(service))
    if (next < from) return from
    if (next <= last) return next
  }
  return timeToMinutes(lastBooking(sorted.at(-1)!))
}

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
