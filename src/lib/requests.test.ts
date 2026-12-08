import { describe, expect, it } from 'vitest'
import { latestOf, newRequests, startsText, waitingText } from './requests'

const NOW = Date.parse('2026-12-08T12:00:00Z')
const ago = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString()

it.each([[0, '1 min'], [12, '12 min'], [59, '59 min'], [60, '1 h'], [23 * 60 + 59, '23 h'], [24 * 60, '1 day'], [49 * 60, '2 days']])('after %i minutes: waiting %s', (minutes, text) => {
  expect(waitingText(ago(minutes), NOW)).toBe(`waiting ${text}`)
})

it('says how soon guests of today come', () => {
  expect(startsText(ago(-185), NOW)).toBe('in 3 h')
  expect(startsText(ago(-40), NOW)).toBe('in 40 min')
  expect(startsText(ago(0), NOW)).toBe('time has passed')
})

describe('new on this device', () => {
  // The database writes microseconds and an offset, the browser milliseconds and Z.
  const requests = [{ id: 'a', created_at: '2026-12-08T10:00:00.123456+00:00' }, { id: 'b', created_at: '2026-12-08T11:30:00+00:00' }]
  const ids = (seen: string | null) => newRequests(requests, seen).map(({ id }) => id)
  it('is what came in since the last look', () => {
    expect(ids('2026-12-08T09:00:00.000Z')).toEqual(['a', 'b'])
    expect(ids('2026-12-08T11:00:00.000Z')).toEqual(['b'])
    expect(ids(null)).toEqual([])
  })
  it('nothing is new after closing the popup, and an answered request doesn’t bring old ones back', () => {
    const seen = latestOf(requests, '2026-12-08T09:00:00.000Z')
    expect(ids(seen)).toEqual([])
    expect(latestOf([requests[0]], seen)).toBe(seen)
    expect(latestOf([], seen)).toBe(seen)
  })
})
