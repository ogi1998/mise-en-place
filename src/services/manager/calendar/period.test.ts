import { describe, expect, it } from 'vitest'
import { areaGuests, dayCell, daysOf, isClosedOn, shifted, type CalendarBooking, type Period } from './period'

describe('days of a view', () => {
  it('a month is whole weeks, Monday first', () => {
    // December 2026 starts on a Tuesday and ends on a Thursday.
    const { from, to, days, month } = daysOf('month', '2026-12-17')
    expect([from, to, days.length, month]).toEqual(['2026-11-30', '2027-01-03', 35, '2026-12'])
  })

  it('a month that starts on a Monday starts there', () => {
    expect(daysOf('month', '2027-02-10').from).toBe('2027-02-01')
    expect(daysOf('month', '2027-02-10').days).toHaveLength(28)
  })

  it('2 weeks are 14 days from the Monday of the week shown; a week is 7', () => {
    expect(daysOf('2w', '2026-12-10')).toMatchObject({ from: '2026-12-07', to: '2026-12-20', month: null })
    expect(daysOf('week', '2026-12-13')).toMatchObject({ from: '2026-12-07', to: '2026-12-13' })
  })

  it('Previous and Next go a month, two weeks or a week', () => {
    expect(shifted('month', '2027-01-31', 1)).toBe('2027-02-28')
    expect(shifted('2w', '2026-12-10', -1)).toBe('2026-11-26')
    expect(shifted('week', '2026-12-10', 1)).toBe('2026-12-17')
  })
})

const booking = (id: string, date: string, time: string, guests: number, area: 'inside' | 'terrace' | null): CalendarBooking => ({
  id, booking_date: date, start_time: `${date}T${time}:00+01:00`, party_size: guests, status: 'confirmed', area_wish: area, service_area_id: null, erased_at: null, guests: null,
})
const areaOf = (b: CalendarBooking) => (b.area_wish === 'inside' || b.area_wish === 'terrace' ? b.area_wish : 'any')
const period: Period = {
  view: 'month', from: '2026-11-30', to: '2027-01-03', days: [], month: '2026-12',
  bookings: [booking('a', '2026-12-10', '20:00', 4, 'inside'), booking('b', '2026-12-10', '19:00', 2, 'terrace'), booking('c', '2026-12-11', '19:00', 3, null)],
  limits: { standard: 60, days: { '2026-12-10': 6, '2026-12-11': null } },
  eventGuests: { '2026-12-10': 2 },
  closed: [{ date_from: '2026-12-24', date_to: '2026-12-26' }],
}

describe('a day of the grid', () => {
  it('counts every guest, events too, against its own max', () => {
    expect(dayCell(period, '2026-12-10', ['inside', 'terrace', 'any'], areaOf)).toMatchObject({ booked: 8, total: 8, max: 6, hasOwnMax: true, full: 'Full +2', tone: 'risk' })
    expect(dayCell(period, '2026-12-11', ['inside', 'terrace', 'any'], areaOf)).toMatchObject({ booked: 3, max: 60, hasOwnMax: false, full: null, tone: 'ok' })
  })

  it('area buttons change counts and list, never the max or Full', () => {
    const inside = dayCell(period, '2026-12-10', ['inside'], areaOf)
    // Event guests have no area: they always count.
    expect(inside).toMatchObject({ booked: 6, max: 6, full: 'Full +2' })
    expect(inside.bookings.map(({ id }) => id)).toEqual(['a'])
  })

  it('lists by time', () => {
    expect(dayCell(period, '2026-12-10', ['inside', 'terrace'], areaOf).bookings.map(({ id }) => id)).toEqual(['b', 'a'])
  })

  it('shows a day with only an event as its guests, not 0', () => {
    expect(dayCell({ ...period, eventGuests: { '2026-12-24': 34 } }, '2026-12-24', ['inside', 'terrace', 'any'], areaOf)).toMatchObject({ booked: 34, total: 34, full: null })
  })

  it('is Full exactly at the max', () => {
    expect(dayCell({ ...period, eventGuests: {} }, '2026-12-10', ['any'], areaOf).full).toBe('Full')
  })

  it('knows closed dates', () => {
    expect([isClosedOn(period.closed, '2026-12-25'), isClosedOn(period.closed, '2026-12-27')]).toEqual([true, false])
  })

  it('counts guests per area in the days given', () => {
    expect(areaGuests(period, ['2026-12-10'], areaOf)).toEqual({ inside: 4, terrace: 2, any: 0 })
  })
})
