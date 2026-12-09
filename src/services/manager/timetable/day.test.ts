import { describe, expect, it } from 'vitest'
import type { BookingStatus } from '@/types/database'
import { areaOf, busiestAt, clock, dayNote, draggedStart, drawnBookings, gridRange, lineCount, listedBookings, positionOf, seatedGuests, suggestedStart, timeAt } from './day'
import type { TimetableBooking } from './types'

/** Winter: Ljubljana is one hour ahead of UTC. */
const booking = (id: string, from: string, to: string, party_size = 2, status: BookingStatus = 'confirmed') =>
  ({ id, status, party_size, start_time: `2026-12-10T${from}:00+01:00`, end_time: `2026-12-10T${to}:00+01:00` }) as TimetableBooking
const ids = (list: TimetableBooking[]) => list.map(({ id }) => id).join('')

describe('the hours shown', () => {
  const hours = (...args: Parameters<typeof gridRange>) => { const { from, to } = gridRange(...args); return `${clock(from)}–${clock(to)}` }
  it('are 16:00–23:00 on a closed day', () => expect(hours([], [])).toBe('16:00–23:00'))
  it('take in the opening hours', () => {
    expect(hours([{ from: '11:30', to: '15:00', last: 60 }], [])).toBe('11:00–23:00')
    expect(hours([{ from: '18:00', to: '23:59', last: 90 }], [])).toBe('16:00–24:00')
  })
  it('take in bookings outside them, in Ljubljana time', () => expect(hours([], [booking('a', '09:30', '11:30')])).toBe('09:00–23:00'))
  it('start at 06:00 at the earliest', () => expect(hours([], [booking('a', '04:00', '07:00')])).toBe('06:00–23:00'))
})

describe('places on the timeline', () => {
  const range = { from: 16 * 60, to: 23 * 60 }
  it('from time to place and back, in quarters of an hour', () => {
    expect(positionOf(16 * 60, range)).toBe(0)
    expect(positionOf(19.5 * 60, range)).toBe(50)
    expect(positionOf(5 * 60, range)).toBe(0)
    expect(clock(timeAt(0.5, range))).toBe('19:30')
    expect(clock(timeAt(0.51, range))).toBe('19:30')
    expect(clock(timeAt(0.54, range))).toBe('19:45')
  })
  it('never so late that a booking can’t start', () => expect(clock(timeAt(1, { from: 16 * 60, to: 24 * 60 }))).toBe('23:15'))
})

it('a dragged booking moves in quarters of an hour and keeps its length inside the hours shown', () => {
  const to = (from: string, until: string, by: number, hours: [number, number] = [16, 23]) => clock(draggedStart(booking('a', from, until), by, { from: hours[0] * 60, to: hours[1] * 60 }))
  expect(to('19:00', '21:00', 44)).toBe('19:45')
  expect(to('19:00', '21:00', -20)).toBe('18:45')
  expect(to('19:00', '21:00', 7)).toBe('19:00')
  expect(to('19:10', '21:10', 3)).toBe('19:10') // not moved, so not straightened either
  expect(to('19:10', '21:10', 15)).toBe('19:30')
  expect(to('19:00', '21:00', 600)).toBe('21:00')
  expect(to('19:00', '21:00', -600)).toBe('16:00')
  expect(to('19:00', '21:00', 600, [16, 24])).toBe('21:45') // ends by 23:59
})

describe('lines and list', () => {
  const day = [booking('c', '20:00', '21:00'), booking('x', '17:00', '19:00', 9, 'cancelled'), booking('b', '19:00', '20:00'), booking('a', '19:00', '22:00'), booking('n', '18:00', '20:00', 5, 'no_show'), booking('d', '21:00', '22:00', 1, 'requested')]
  it('one line each by start, the longer first, only those that count', () => expect(ids(drawnBookings(day))).toBe('abcd'))
  it('the list has the others at the end', () => expect(ids(listedBookings(day))).toMatch(/^(ab|ba)cdxn$/))
  it('at least 11 lines, always 3 free ones', () => expect([0, 8, 9, 20].map(lineCount)).toEqual([11, 11, 12, 23]))
  it('does not change the list it gets', () => { drawnBookings(day); listedBookings(day); expect(ids(day)).toBe('cxband') })
})

it('finds the busiest quarter of an hour, without those that don’t count', () => {
  const range = { from: 16 * 60, to: 23 * 60 }
  const day = [booking('a', '18:00', '20:00', 4), booking('b', '19:15', '21:00', 6), booking('c', '20:00', '22:00', 3), booking('x', '18:00', '22:00', 50, 'cancelled')]
  expect(busiestAt(day, range)).toEqual({ at: 19.25 * 60, guests: 10 }) // at 20:00 the 4 have left
  expect(busiestAt([], range)).toBeNull()
})

it('counts who is at the table', () => expect(seatedGuests([booking('a', '18:00', '20:00', 4, 'seated'), booking('b', '18:00', '20:00', 3)])).toBe(4))

it('knows the area, also of old bookings with a room', () => {
  const rooms = [{ id: 'hall', is_indoor: true }, { id: 'out', is_indoor: false }]
  expect(areaOf({ area_wish: 'terrace', service_area_id: 'hall' }, rooms)).toBe('terrace')
  expect(areaOf({ area_wish: null, service_area_id: 'hall' }, rooms)).toBe('inside')
  expect(areaOf({ area_wish: null, service_area_id: 'out' }, rooms)).toBe('terrace')
  expect(areaOf({ area_wish: null, service_area_id: null }, rooms)).toBe('any')
})

it('says why a day is different', () => {
  const note = (...args: [Parameters<typeof dayNote>[0]]) => dayNote(args[0], (time) => time)
  const service = { from: '12:00', to: '16:00', last: 60 }
  expect(note({ source: 'week', label: null, services: [service] })).toBeNull()
  expect(note({ source: 'week', label: null, services: [] })).toEqual({ text: 'Closed by the opening hours', isClosed: true })
  expect(note({ source: 'closed_date', label: 'Holidays', services: [] })?.text).toBe('Closed: Holidays')
  expect(note({ source: 'holiday', label: 'Christmas', services: [service] })).toEqual({ text: 'Holiday hours · 12:00–16:00', isClosed: false })
})

it('suggests a start', () => {
  const services = [{ from: '12:00', to: '15:00', last: 60 }, { from: '18:00', to: '22:00', last: 90 }]
  // Today: the next half hour, inside the opening hours.
  expect(clock(suggestedStart(services, 9 * 60))).toBe('12:00')
  expect(clock(suggestedStart(services, 12 * 60 + 40))).toBe('13:00')
  expect(clock(suggestedStart(services, 13 * 60 + 40))).toBe('14:00')
  expect(clock(suggestedStart(services, 14 * 60 + 10))).toBe('18:00')
  expect(clock(suggestedStart(services, 17 * 60 + 30))).toBe('18:00')
  expect(clock(suggestedStart(services, 19 * 60 + 10))).toBe('19:30')
  expect(clock(suggestedStart(services, 20 * 60 + 10))).toBe('20:30')
  expect(clock(suggestedStart(services, 20 * 60 + 40))).toBe('20:30')
  expect(clock(suggestedStart([], 17 * 60 + 10))).toBe('17:30')
  expect(clock(suggestedStart([], 23 * 60 + 50))).toBe('23:00')
  // Other days: dinner, else the first service, else 19:00.
  expect(clock(suggestedStart(services, null))).toBe('18:00')
  expect(clock(suggestedStart([services[0]], null))).toBe('12:00')
  expect(clock(suggestedStart([], null))).toBe('19:00')
})
