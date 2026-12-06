import { describe, expect, it } from 'vitest'
import { displayDate, displayTime } from './display'
import { readPreferences, startPath } from './ui-preferences'

describe('displayDate', () => {
  it.each([
    ['text', '7 Dec 2026', 'Monday, 7 December'],
    ['dots', '07.12.2026', 'Monday, 07.12.'],
    ['iso', '2026-12-07', 'Monday, 2026-12-07'],
  ] as const)('%s', (format, plain, weekday) => {
    expect(displayDate('2026-12-07', format)).toBe(plain)
    expect(displayDate('2026-12-07', format, { weekday: 'long', month: 'long', year: false })).toBe(weekday)
  })

  it('shows an instant as its Ljubljana date', () => {
    expect(displayDate('2026-12-06T23:30:00Z', 'iso')).toBe('2026-12-07')
  })
})

describe('displayTime', () => {
  it.each([
    ['00:00', '12:00 AM'],
    ['09:05:00', '9:05 AM'],
    ['12:00', '12:00 PM'],
    ['19:30', '7:30 PM'],
    ['24:00', '12:00 AM'],
    ['2026-12-07T18:30:00+00:00', '7:30 PM'],
  ])('%s on a 12-hour clock', (value, expected) => expect(displayTime(value, '12')).toBe(expected))

  it('24-hour clock', () => {
    expect(displayTime('19:30:00', '24')).toBe('19:30')
    expect(displayTime('2026-12-07T18:30:00+00:00', '24')).toBe('19:30')
  })
})

describe('preferences', () => {
  it('ignore unknown values', () => {
    expect(readPreferences(() => 'nonsense')).toMatchObject({ theme: 'light', clock: '24', weekStart: 'monday', startPage: 'home' })
  })

  it('never start on a foreign address', () => {
    expect(startPath(() => 'https://evil.com')).toBe('/dashboard')
    expect(startPath((name) => (name === 'mep-start' ? 'timetable' : undefined))).toBe('/timetable')
  })
})
