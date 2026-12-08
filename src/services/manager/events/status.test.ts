import { describe, expect, it } from 'vitest'
import { eventsInTab, eventStatus, isEventLocked, upcomingSummary } from './status'
import type { EventWithTotals } from './types'

const NOW = new Date('2026-12-31T12:00:00+01:00')

function event(values: Partial<EventWithTotals> = {}): EventWithTotals {
  return {
    id: 'x', restaurant_id: 'r', name: 'Event', kind: 'standalone', status: 'published', is_public: true,
    date: '2027-01-10', time_start: '19:00:00', time_end: '22:00:00', capacity: 10, signups_closed: false, closes_hours: 24,
    price_mode: 'free', price_cents: null, weekdays: [], valid_from: null, valid_until: null, daily_limit: null, people_per_package: 2, waiting_list: true, courses: null, notes: null, arrival_times: [], payment_days: 3,
    taken: 0, waiting: 0, paid_cents: 0, unpaid_cents: 0, ...values,
  }
}

describe('status', () => {
  const past = { date: '2026-12-30' }
  it.each<[string, Partial<EventWithTotals>, string]>([
    ['open', {}, 'open'],
    ['cancelled wins over past', { ...past, status: 'cancelled' }, 'cancelled'],
    ['past wins over draft', { ...past, status: 'draft' }, 'past'],
    ['draft wins over full', { status: 'draft', taken: 10 }, 'draft'],
    ['draft without a date', { status: 'draft', date: null, time_start: null, time_end: null }, 'draft'],
    ['every place taken', { taken: 10, waiting: 3 }, 'full'],
    ['one place left', { taken: 9, waiting: 3 }, 'open'],
    ['no limit', { taken: 500, capacity: null }, 'open'],
    ['closed by staff', { signups_closed: true }, 'full'],
    ['full wins over closed', { date: '2026-12-31', taken: 10 }, 'full'],
    ['deadline passed', { date: '2026-12-31' }, 'closed'],
    ['exactly at the deadline', { date: '2027-01-01', time_start: '12:00' }, 'closed'],
    ['a minute before the deadline', { date: '2027-01-01', time_start: '12:01' }, 'open'],
    ['going on now', { date: '2026-12-31', time_start: '10:00', time_end: '14:00' }, 'closed'],
    ['ended this minute', { date: '2026-12-31', time_start: '10:00', time_end: '12:00' }, 'past'],
    ['package until today', { kind: 'package', date: null, valid_until: '2026-12-31' }, 'open'],
    ['package until yesterday', { kind: 'package', date: null, valid_until: '2026-12-30' }, 'past'],
  ])('%s', (_, values, status) => expect(eventStatus(event(values), NOW)).toBe(status))

  it('an event past midnight ends on the next day, in Ljubljana time', () => {
    const party = event({ date: '2026-12-31', time_start: '19:00', time_end: '01:00' })
    expect(eventStatus(party, new Date('2027-01-01T00:59:00+01:00'))).toBe('closed')
    expect(eventStatus(party, new Date('2027-01-01T01:00:00+01:00'))).toBe('past')
  })
})

it('cancelled and past events are locked, a draft never is', () => {
  const locked = (values: Partial<EventWithTotals>) => isEventLocked(event(values), NOW)
  expect([locked({}), locked({ date: '2026-12-30' }), locked({ status: 'cancelled' }), locked({ status: 'draft', date: '2026-12-30' })]).toEqual([false, true, true, false])
})

const EVENTS = [
  event({ name: 'later', date: '2027-02-01', taken: 4, waiting: 1, paid_cents: 9000 }),
  event({ name: 'package', kind: 'package', date: null, valid_until: '2027-03-01' }),
  event({ name: 'evening', time_start: '20:00', taken: 10, waiting: 2, unpaid_cents: 500 }),
  event({ name: 'morning', time_start: '09:00' }),
  event({ name: 'draft', status: 'draft', date: null, taken: 1 }),
  event({ name: 'old', date: '2026-01-01', taken: 7 }),
  event({ name: 'cancelled', status: 'cancelled', taken: 7 }),
]

it('sorts upcoming soonest first and past latest first', () => {
  const names = (tab: Parameters<typeof eventsInTab>[1]) => eventsInTab(EVENTS, tab, NOW).map((e) => e.name)
  expect(names('upcoming')).toEqual(['morning', 'evening', 'later', 'package'])
  expect(names('drafts')).toEqual(['draft'])
  expect(names('past')).toEqual(['cancelled', 'old'])
})

it('adds up upcoming events only, without packages', () => {
  const { upcoming, ...numbers } = upcomingSummary(EVENTS, NOW)
  expect(upcoming).toHaveLength(3)
  expect(numbers).toEqual({ taken: 14, waiting: 3, paidCents: 9000, unpaidCents: 500, capacity: 30 })
  expect(upcomingSummary([...EVENTS, event({ capacity: null })], NOW).capacity).toBeNull()
  expect(upcomingSummary([], NOW)).toMatchObject({ taken: 0, capacity: null })
})
