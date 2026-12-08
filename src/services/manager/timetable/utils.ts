import type { DaySchedule, TimetableBooking, TimetableTable } from './types'
import { holdsPlace, isAtTable } from '@/lib/bookings'
import { minutesOfDay } from '@/lib/dates'
import type { Service } from '@/lib/opening-hours'

export const COL_WIDTH = 20   // px per 15min slot (default, kept for backward compat)
export const ROW_HEIGHT = 52  // px per table row
export const HEADER_HEIGHT = 40 // px for time header

export const ZOOM_LEVELS = [
  { colWidth: 5, labelInterval: 120 },
  { colWidth: 10, labelInterval: 60 },
  { colWidth: 20, labelInterval: 30 },
  { colWidth: 40, labelInterval: 15 },
] as const

export const DEFAULT_ZOOM_INDEX = 2

// Convert "HH:MM" to total minutes from midnight
export function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number)
  return h * 60 + m
}

/** 16:00–23:00, extended to the opening hours and the bookings of the day, in whole hours from 06:00 to 24:00. */
export function gridHours(services: Service[], bookings: Pick<TimetableBooking, 'start_time' | 'end_time'>[]): DaySchedule {
  const starts = [16 * 60, ...services.map(({ from }) => timeToMinutes(from)), ...bookings.map((b) => minutesOfDay(b.start_time))]
  const ends = [23 * 60, ...services.map(({ to }) => timeToMinutes(to)), ...bookings.map((b) => minutesOfDay(b.end_time))]
  const hour = (value: number) => `${String(Math.min(24, Math.max(6, value))).padStart(2, '0')}:00`
  return { open_time: hour(Math.floor(Math.min(...starts) / 60)), close_time: hour(Math.ceil(Math.max(...ends) / 60)) }
}

// Generate time labels for the grid header
export function generateTimeLabels(schedule: DaySchedule, labelInterval = 30): string[] {
  const start = timeToMinutes(schedule.open_time)
  const end = timeToMinutes(schedule.close_time)
  const labels: string[] = []

  for (let m = start; m <= end; m += labelInterval) {
    const h = Math.floor(m / 60).toString().padStart(2, '0')
    const min = (m % 60).toString().padStart(2, '0')
    labels.push(`${h}:${min}`)
  }

  return labels
}

// Calculate booking block position and width in pixels
export function bookingToStyle(
  startIso: string,
  endIso: string,
  schedule: DaySchedule,
  colWidth = 20
) {
  const originMinutes = timeToMinutes(schedule.open_time)
  const startMinutes = minutesOfDay(startIso)
  const endMinutes = startMinutes + (Date.parse(endIso) - Date.parse(startIso)) / 60_000

  const left = ((startMinutes - originMinutes) / 15) * colWidth
  const width = ((endMinutes - startMinutes) / 15) * colWidth

  return { left, width }
}

// Width of buffer tail in px (always 30min = 2 columns)
export function bufferTailWidth(colWidth = 20): number {
  return (30 / 15) * colWidth
}

// Total grid width in px
export function gridWidth(schedule: DaySchedule, colWidth = 20): number {
  const start = timeToMinutes(schedule.open_time)
  const end = timeToMinutes(schedule.close_time)
  return ((end - start) / 15) * colWidth
}

// NOW line position in px, returns null if outside schedule
export function nowLineLeft(schedule: DaySchedule, colWidth = 20): number | null {
  const nowMinutes = minutesOfDay()
  const start = timeToMinutes(schedule.open_time)
  const end = timeToMinutes(schedule.close_time)

  if (nowMinutes < start || nowMinutes > end) return null
  return ((nowMinutes - start) / 15) * colWidth
}

type Room = { id: string; is_indoor: boolean }
type Area = { area: Room; tables: TimetableTable[] }

/**
 * Where each booking is shown: under the id of the table its note names, otherwise under the id of a room ("Unassigned"):
 * its own (old bookings), else the first one that fits the wish, else the first. So it never disappears, unless its room is
 * switched off on the screen. Two rooms can have a table with the same name; then the one in the booking's room wins.
 */
export function bookingRows(bookings: TimetableBooking[], areas: Area[], rooms: Room[]): Map<string, TimetableBooking[]> {
  const rows = new Map<string, TimetableBooking[]>()
  for (const booking of bookings.filter((b) => holdsPlace(b.status))) {
    const room = rooms.find(({ id }) => id === booking.service_area_id)
      ?? (booking.area_wish && rooms.find(({ is_indoor }) => is_indoor === (booking.area_wish === 'inside')))
      ?? rooms[0]
    const ownFirst = [...areas].sort((a, b) => Number(b.area.id === room?.id) - Number(a.area.id === room?.id))
    const row = ownFirst.flatMap(({ tables }) => tables).find((table) => isAtTable(booking, table))?.id ?? room?.id ?? ''
    rows.set(row, [...(rows.get(row) ?? []), booking])
  }
  return rows
}

/** Bookings of one row that overlap go below each other: the line of each booking, and how many lines the row needs. */
export function stackBookings(bookings: TimetableBooking[]): { lines: Map<string, number>; count: number } {
  const ends: number[] = []
  const lines = new Map<string, number>()
  for (const booking of [...bookings].sort((a, b) => Date.parse(a.start_time) - Date.parse(b.start_time))) {
    const free = ends.findIndex((end) => end <= Date.parse(booking.start_time))
    const line = free === -1 ? ends.length : free
    ends[line] = Date.parse(booking.end_time)
    lines.set(booking.id, line)
  }
  return { lines, count: Math.max(1, ends.length) }
}
