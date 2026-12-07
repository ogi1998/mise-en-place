import { describe, expect, it } from 'vitest'
import type { TimetableBooking, TimetableTable } from './types'
import { bookingRows, stackBookings } from './utils'

const table = (id: string, name: string) => ({ id, name }) as TimetableTable
const AREAS = [{ area: { id: 'inside' }, tables: [table('i1', '1'), table('r1', 'R1')] }, { area: { id: 'terrace' }, tables: [table('t1', '1'), table('t4', 'T4')] }]
const booking = (id: string, area: string, table_note: string | null, from = '18:00', to = '20:00', status = 'confirmed') =>
  ({ id, service_area_id: area, table_note, status, start_time: `2026-12-10T${from}:00Z`, end_time: `2026-12-10T${to}:00Z` }) as TimetableBooking

describe('rows', () => {
  const rowOf = (b: TimetableBooking, areas = AREAS) => [...bookingRows([b], areas, ['inside', 'terrace'])][0]?.[0]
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
  it('shows only bookings that hold a place', () => expect(rowOf(booking('a', 'inside', 'R1', '18:00', '20:00', 'cancelled'))).toBeUndefined())
})

it('puts overlapping bookings below each other', () => {
  const { lines, count } = stackBookings([booking('c', 'x', null, '20:00', '22:00'), booking('a', 'x', null), booking('b', 'x', null, '19:00', '21:00')])
  expect(Object.fromEntries(lines)).toEqual({ a: 0, b: 1, c: 0 })
  expect(count).toBe(2)
  expect(stackBookings([]).count).toBe(1)
})
