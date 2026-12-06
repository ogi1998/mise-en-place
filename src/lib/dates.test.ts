import { describe, expect, it } from 'vitest'
import {
  addDays, addMonths, dateOf, dayEnd, dayOfWeek, dayStart, daysInMonth, formatDate, formatTime, instantAt,
  instantAtMinutes, minutesOfDay, monthRange, today,
} from './dates'

const HOUR = 60 * 60 * 1000
const iso = (date: Date) => date.toISOString()
const hoursIn = (date: string) => (dayEnd(date).getTime() + 1 - dayStart(date).getTime()) / HOUR

describe('today', () => {
  it('is already the next day in Ljubljana while UTC is still on the old one', () => {
    expect(today(new Date('2026-12-06T22:59:59Z'))).toBe('2026-12-06')
    expect(today(new Date('2026-12-06T23:00:00Z'))).toBe('2026-12-07')
    expect(today(new Date('2026-07-14T21:59:59Z'))).toBe('2026-07-14')
    expect(today(new Date('2026-07-14T22:00:00Z'))).toBe('2026-07-15')
  })

  it('changes year at midnight in Ljubljana', () => {
    expect(today(new Date('2026-12-31T22:30:00Z'))).toBe('2026-12-31')
    expect(today(new Date('2026-12-31T23:00:00Z'))).toBe('2027-01-01')
  })
})

describe('day start and end', () => {
  it('uses the winter and the summer offset', () => {
    expect(iso(dayStart('2026-12-06'))).toBe('2026-12-05T23:00:00.000Z')
    expect(iso(dayEnd('2026-12-06'))).toBe('2026-12-06T22:59:59.999Z')
    expect(iso(dayStart('2026-07-15'))).toBe('2026-07-14T22:00:00.000Z')
    expect(iso(dayEnd('2026-07-15'))).toBe('2026-07-15T21:59:59.999Z')
  })

  it('has 23 hours on the last Sunday of March', () => {
    expect(iso(dayStart('2026-03-29'))).toBe('2026-03-28T23:00:00.000Z')
    expect(iso(dayEnd('2026-03-29'))).toBe('2026-03-29T21:59:59.999Z')
    expect(hoursIn('2026-03-29')).toBe(23)
  })

  it('has 25 hours on the last Sunday of October', () => {
    expect(iso(dayStart('2026-10-25'))).toBe('2026-10-24T22:00:00.000Z')
    expect(iso(dayEnd('2026-10-25'))).toBe('2026-10-25T22:59:59.999Z')
    expect(hoursIn('2026-10-25')).toBe(25)
  })

  it('gives today for both ends of a clock-change day', () => {
    for (const date of ['2026-03-29', '2026-10-25']) {
      expect(dateOf(dayStart(date))).toBe(date)
      expect(dateOf(dayEnd(date))).toBe(date)
    }
  })
})

describe('date and time to an instant', () => {
  it('reads the time on the Ljubljana clock', () => {
    expect(iso(instantAt('2026-12-01', '14:30'))).toBe('2026-12-01T13:30:00.000Z')
    expect(iso(instantAt('2026-07-15', '14:30:00'))).toBe('2026-07-15T12:30:00.000Z')
  })

  it('is right before and after the clock change on the same day', () => {
    expect(iso(instantAt('2026-03-29', '01:30'))).toBe('2026-03-29T00:30:00.000Z')
    expect(iso(instantAt('2026-03-29', '12:00'))).toBe('2026-03-29T10:00:00.000Z')
    expect(iso(instantAt('2026-10-25', '01:30'))).toBe('2026-10-24T23:30:00.000Z')
    expect(iso(instantAt('2026-10-25', '12:00'))).toBe('2026-10-25T11:00:00.000Z')
  })

  it('continues into the next day after 24:00', () => {
    expect(iso(instantAtMinutes('2026-12-31', 24 * 60 + 30))).toBe('2026-12-31T23:30:00.000Z')
  })

  it('shows every quarter of an hour as it was entered', () => {
    for (const date of ['2026-01-15', '2026-07-15', '2026-10-25']) {
      for (let minutes = 0; minutes < 24 * 60; minutes += 15) {
        expect(minutesOfDay(instantAtMinutes(date, minutes))).toBe(minutes)
      }
    }
  })
})

describe('calendar dates', () => {
  it('adds days across clock changes, months and years', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30')
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26')
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31')
  })

  it('adds months and stops at the end of a shorter month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28')
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29')
    expect(addMonths('2026-12-06', 6)).toBe('2027-06-06')
    expect(addMonths('2026-03-31', -1)).toBe('2026-02-28')
  })

  it('knows month lengths and weekdays', () => {
    expect(daysInMonth(2028, 2)).toBe(29)
    expect(monthRange(2026, 2)).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(dayOfWeek('2026-12-07')).toBe(1)
    expect(dayOfWeek('2026-12-06')).toBe(7)
  })
})

describe('display', () => {
  it('shows instants in Ljubljana time', () => {
    expect(formatTime('2026-12-01T13:30:00+00:00')).toBe('14:30')
    expect(formatTime('2026-07-14T22:05:00+00:00')).toBe('00:05')
    expect(formatDate('2026-12-31T23:30:00Z', 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })).toBe('1 January 2027')
  })

  it('never moves a calendar date', () => {
    expect(formatDate('2026-12-06', 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' })).toBe('Sunday 6 December')
  })
})
