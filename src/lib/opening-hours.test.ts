import { describe, expect, it } from 'vitest'
import { openingHoursSchema } from '@/schemas/manager/settings/opening-hours'
import {
  easterSunday, hoursError, hoursOn, isSummer, KNOWN_HOLIDAYS, lastBooking, newService, offeredTimes, openDays, publishedHours, servicesError,
  STARTING_HOURS as HOURS, type ClosedDate, type Service,
} from './opening-hours'

const closed = (date_from: string, date_to = date_from, reason: string | null = null): ClosedDate => ({ id: date_from, date_from, date_to, reason })
const open = (date: string, closedDates: ClosedDate[] = []) => hoursOn(date, HOURS, closedDates).services.map(({ from, to }) => `${from}–${to}`)
const lasts = (date: string) => hoursOn(date, HOURS, []).services.map(lastBooking)
/** The rest of the year with other services on one day, 0 = Monday. */
const withDay = (day: number, services: Service[]) => HOURS.rest.map((old, index) => (index === day ? services : old))

describe('starting hours', () => {
  it('follow the spec in summer', () => {
    expect(open('2027-07-01')).toEqual(['18:00–22:00']) // Thursday
    expect(lasts('2027-07-01')).toEqual(['20:30'])
    expect(open('2027-07-04')).toEqual([]) // Sunday
    expect(open('2027-09-13')).toEqual(['18:00–22:00']) // Monday, the last day
  })
  it('follow the spec in the rest of the year', () => {
    expect(open('2027-09-14')).toEqual([]) // Tuesday
    expect(open('2027-06-30')).toEqual([]) // Wednesday
    expect(open('2026-12-11')).toEqual(['12:00–15:00', '18:00–21:00'])
    expect(lasts('2026-12-11')).toEqual(['14:00', '19:30'])
    expect(open('2026-12-13')).toEqual(['12:00–16:00'])
    expect(lasts('2026-12-13')).toEqual(['15:00'])
  })
  it('have the holidays of the spec, also on days that are closed in the week', () => {
    expect(open('2026-12-24')).toEqual(['12:00–16:00'])
    expect(open('2026-12-31')).toEqual(['18:00–23:00'])
    expect(open('2029-12-24')).toEqual(['12:00–16:00']) // Monday
    for (const date of ['2027-02-14', '2027-08-15', '2027-03-28', '2027-03-29']) expect(open(date), date).toEqual([])
  })
  it('are valid', () => {
    expect(hoursError(HOURS)).toBeNull()
    expect(openingHoursSchema.parse(HOURS)).toEqual(HOURS)
    expect(new Set(KNOWN_HOLIDAYS.map(({ on }) => on)).size).toBe(KNOWN_HOLIDAYS.length)
  })
})

it.each([[2024, '2024-03-31'], [2025, '2025-04-20'], [2026, '2026-04-05'], [2027, '2027-03-28'], [2038, '2038-04-25']])('Easter %i', (year, date) => {
  expect(easterSunday(year)).toBe(date)
})

it('a season can go over New Year', () => {
  const season = { summer_from: '12-01', summer_to: '02-28' }
  expect(['2026-12-01', '2027-01-15', '2027-02-28', '2027-03-01', '2026-11-30'].map((date) => isSummer(season, date))).toEqual([true, true, true, false, false])
})

describe('closed dates', () => {
  it('beat holidays and the week, on every day of the range', () => {
    const range = [closed('2026-12-23', '2026-12-25', 'Renovation')]
    expect(hoursOn('2026-12-24', HOURS, range)).toEqual({ services: [], source: 'closed_date', label: 'Renovation' })
    expect(open('2026-12-25', range)).toEqual([])
    expect(open('2026-12-26', range)).toEqual(['12:00–15:00', '18:00–21:00'])
  })
  it('are left out of the booking page, like the days closed in the week', () => {
    expect(openDays(HOURS, [closed('2026-12-11')], '2026-12-07', 0, 7)).toEqual(['2026-12-10', '2026-12-12', '2026-12-13'])
  })
  it('today is left out when its last booking is over', () => {
    expect(openDays(HOURS, [], '2026-12-13', 14 * 60 + 59, 1)).toEqual(['2026-12-13'])
    expect(openDays(HOURS, [], '2026-12-13', 15 * 60, 1)).toEqual([])
  })
})

describe('times guests can book', () => {
  const friday = hoursOn('2026-12-11', HOURS, []).services
  it('run from opening to the last booking', () => {
    expect(offeredTimes(friday, 30)).toEqual(['12:00', '12:30', '13:00', '13:30', '14:00', '18:00', '18:30', '19:00', '19:30'])
    expect(offeredTimes(friday, 60)).toEqual(['12:00', '13:00', '14:00', '18:00', '19:00'])
  })
  it('leave out what is too soon', () => expect(offeredTimes(friday, 30, 18 * 60 + 1)).toEqual(['18:30', '19:00', '19:30']))
  it('show a time once when one service ends as the next starts', () => {
    expect(offeredTimes([{ from: '12:00', to: '13:00', last: 0 }, { from: '13:00', to: '14:00', last: 30 }], 30)).toEqual(['12:00', '12:30', '13:00', '13:30'])
  })
  it('are none on a closed day', () => expect(offeredTimes([], 30)).toEqual([]))
})

describe('checks', () => {
  const lunch = { from: '12:00', to: '15:00', last: 60 }
  it('refuse what can’t be booked', () => {
    expect(servicesError([{ ...lunch, to: '12:00' }])).toContain('closing')
    expect(servicesError([{ ...lunch, to: '13:00' }])).toContain('last booking')
    expect(servicesError([{ from: '14:00', to: '20:00', last: 60 }, lunch])).toContain('overlap')
    expect(servicesError([{ from: '15:00', to: '20:00', last: 60 }, lunch])).toBeNull()
  })
  it('say where the mistake is', () => {
    expect(hoursError({ ...HOURS, rest: withDay(1, [{ ...lunch, to: '11:00' }]) })).toBe('Rest of year, Tuesday: closing must be after opening.')
    expect(hoursError({ ...HOURS, summer_to: HOURS.summer_from })).toContain('different days')
    expect(hoursError({ ...HOURS, holidays: [...HOURS.holidays, HOURS.holidays[0]] })).toContain('twice')
  })
  it.each([
    ['three services', { rest: withDay(0, [lunch, { from: '15:00', to: '17:00', last: 0 }, { from: '18:00', to: '21:00', last: 60 }]) }],
    ['six days', { summer: HOURS.summer.slice(1) }],
    ['a time off the quarter hour', { rest: withDay(0, [{ ...lunch, from: '12:10' }]) }],
    ['a time before 06:00', { rest: withDay(0, [{ ...lunch, from: '05:45' }]) }],
    ['an unknown last booking', { rest: withDay(0, [{ ...lunch, last: 10 }]) }],
    ['another interval', { slot_interval: 20 }],
    ['a day that doesn’t exist', { summer_to: '09-31' }],
    ['a holiday that doesn’t exist', { holidays: [{ on: '02-30', name: 'X', services: [] }] }],
    ['overlapping services', { rest: withDay(0, [lunch, { from: '14:00', to: '21:00', last: 60 }]) }],
    ['anything else', { restaurant_id: 'x' }],
  ])('the server refuses %s', (_, change) => expect(openingHoursSchema.safeParse({ ...HOURS, ...change }).success).toBe(false))
  it('the server puts services in order', () => {
    const dinner = { from: '18:00', to: '21:00', last: 90 }
    expect(openingHoursSchema.parse({ ...HOURS, rest: withDay(0, [dinner, lunch]) }).rest[0]).toEqual([lunch, dinner])
  })
  it('a second service is the missing one', () => {
    expect(newService([])).toEqual({ from: '18:00', to: '22:00', last: 90 })
    expect(newService([{ from: '18:00', to: '22:00', last: 90 }])).toEqual(lunch)
    expect(newService([lunch]).from).toBe('18:00')
  })
})

describe('what guests see', () => {
  it('days with the same hours are one line', () => {
    const { week, until } = publishedHours(HOURS, [], '2026-11-10')
    expect(week.map(({ from, to, services }) => [from, to, services.length])).toEqual([[1, 3, 0], [4, 6, 2], [7, 7, 1]])
    expect(until).toBe('2027-06-30')
    expect(publishedHours(HOURS, [], '2027-07-10').until).toBe('2027-09-13')
  })
  it('has no end when both seasons are the same', () => expect(publishedHours({ ...HOURS, summer: HOURS.rest }, [], '2026-11-10').until).toBeNull())
  it('lists holidays and closed dates of the next 30 days', () => {
    expect(publishedHours(HOURS, [closed('2026-12-10', '2026-12-11')], '2026-12-08').exceptions.map(({ from, to, services }) => [from, to, services.length])).toEqual([
      ['2026-12-10', '2026-12-11', 0], ['2026-12-24', '2026-12-25', 1], ['2026-12-31', '2026-12-31', 1], ['2027-01-01', '2027-01-01', 1],
    ])
  })
  it('says nothing about a day that is closed anyway, and follows a long closure to its end', () => {
    expect(publishedHours(HOURS, [closed('2026-11-11')], '2026-11-10').exceptions).toEqual([])
    expect(publishedHours(HOURS, [closed('2026-11-15', '2027-02-20')], '2026-11-10').exceptions).toEqual([{ from: '2026-11-15', to: '2027-02-20', services: [] }])
  })
  it('never tells the reason', () => {
    expect(JSON.stringify(publishedHours(HOURS, [closed('2026-12-10', '2026-12-11', 'Secret')], '2026-12-08'))).not.toContain('Secret')
  })
})
