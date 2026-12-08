import { describe, expect, it } from 'vitest'
import type { TimetableBooking, TimetableTable } from './types'
import { bookingRows, gridHours, stackBookings } from './utils'

const table = (id: string, name: string) => ({ id, name }) as TimetableTable
const AREAS = [{ area: { id: 'inside', is_indoor: true }, tables: [table('i1', '1'), table('r1', 'R1')] }, { area: { id: 'terrace', is_indoor: false }, tables: [table('t1', '1'), table('t4', 'T4')] }]
const booking = (id: string, area: string, table_note: string | null, from = '18:00', to = '20:00', status = 'confirmed') =>
  ({ id, service_area_id: area, table_note, status, start_time: `2026-12-10T${from}:00Z`, end_time: `2026-12-10T${to}:00Z` }) as TimetableBooking

describe('rows', () => {
  const rowOf = (b: TimetableBooking, areas = AREAS) => [...bookingRows([b], areas, AREAS.map(({ area }) => area))][0]?.[0]
  it('the note puts a booking in a table’s row, in any area', () => {
    expect(rowOf(booking('a', 'inside', 't4'))).toBe('t4')
    expect(rowOf(booking('a', 'terrace', '1'))).toBe('t1')
    expect(rowOf(booking('a', 'inside', '1'))).toBe('i1')
  })
  it('everything else is unassigned in its area', () => {
    expect(rowOf(booking('a', 'terrace', null))).toBe('terrace')
    expect(rowOf(booking('a', 'inside', 'by the window'))).toBe('inside')
    expect(rowOf(booking('a', 'closed for good', null))).toBe('inside')
  })
  it('a booking without a room goes where its wish fits', () => {
    const wish = (area_wish: 'inside' | 'terrace' | null, table_note: string | null = null) => ({ ...booking('a', '', table_note), service_area_id: null, area_wish })
    expect(rowOf(wish('terrace'))).toBe('terrace')
    expect(rowOf(wish('inside'))).toBe('inside')
    expect(rowOf(wish(null))).toBe('inside')
    expect(rowOf(wish('terrace', '1'))).toBe('t1')
    expect([...bookingRows([wish('terrace')], AREAS, [AREAS[0].area])][0][0]).toBe('inside') // the terrace is closed
  })
  it('shows only bookings that hold a place', () => expect(rowOf(booking('a', 'inside', 'R1', '18:00', '20:00', 'cancelled'))).toBeUndefined())
})

describe('hours of the grid', () => {
  const hours = (...args: Parameters<typeof gridHours>) => Object.values(gridHours(...args)).join('–')
  it('are 16:00–23:00 on a closed day', () => expect(hours([], [])).toBe('16:00–23:00'))
  it('take in the opening hours', () => {
    expect(hours([{ from: '11:30', to: '15:00', last: 60 }], [])).toBe('11:00–23:00')
    expect(hours([{ from: '18:00', to: '23:59', last: 90 }], [])).toBe('16:00–24:00')
  })
  it('take in bookings outside them, in Ljubljana time', () => expect(hours([], [booking('a', 'x', null, '08:30', '10:30')])).toBe('09:00–23:00'))
  it('start at 06:00 at the earliest', () => expect(hours([], [booking('a', 'x', null, '03:00', '06:00')])).toBe('06:00–23:00'))
})

it('puts overlapping bookings below each other', () => {
  const { lines, count } = stackBookings([booking('c', 'x', null, '20:00', '22:00'), booking('a', 'x', null), booking('b', 'x', null, '19:00', '21:00')])
  expect(Object.fromEntries(lines)).toEqual({ a: 0, b: 1, c: 0 })
  expect(count).toBe(2)
  expect(stackBookings([]).count).toBe(1)
})
