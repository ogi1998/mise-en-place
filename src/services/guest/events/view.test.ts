import { describe, expect, it } from 'vitest'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import { eventWords, guestEvent, shorten } from './view'

const NOW = new Date('2026-12-10T12:00:00+01:00')
const ROW: Parameters<typeof guestEvent>[0] = {
  id: 'e', kind: 'standalone', status: 'published', name: 'Delavnica', date: '2026-12-20', time_start: '19:00:00', time_end: '22:00:00', valid_until: null,
  capacity: 10, signups_closed: false, closes_hours: 24, is_public: true, price_mode: 'person', price_cents: 4500, taken: 4,
  texts: { sl: { label: 'Kuharska delavnica', text: 'Kuhamo.', menu: 'x' }, en: { name: 'Class' } },
}
const view = (changes: Partial<typeof ROW>) => guestEvent({ ...ROW, ...changes }, NOW)

describe('what guests see', () => {
  it('only the public facts', () => {
    expect(view({})).toEqual({
      id: 'e', kind: 'standalone', name: 'Delavnica', date: '2026-12-20', time: '19:00', price_mode: 'person', price_cents: 4500, state: 'open', placesLeft: 6,
      texts: { sl: { name: undefined, label: 'Kuharska delavnica', text: 'Kuhamo.' }, en: { name: 'Class', label: undefined, text: undefined } },
    })
  })

  it.each<[string, Partial<typeof ROW>]>([
    ['a draft', { status: 'draft' }],
    ['a cancelled event', { status: 'cancelled' }],
    ['a private event', { is_public: false }],
    ['a package', { kind: 'package', date: null, valid_until: '2027-01-01' }],
    ['one that has started', { date: '2026-12-10', time_start: '12:00' }],
    ['a past one', { date: '2026-12-09' }],
  ])('never %s', (_, changes) => expect(view(changes)).toBeNull())

  it('whether it can still be booked', () => {
    expect(view({ taken: 10 })).toMatchObject({ state: 'full', placesLeft: 0 })
    expect(view({ signups_closed: true })).toMatchObject({ state: 'full' })
    expect(view({ date: '2026-12-11', time_start: '11:00' })).toMatchObject({ state: 'closed' })
    expect(view({ capacity: null })).toMatchObject({ state: 'open', placesLeft: null })
  })
})

it('each text falls back to Slovenian on its own', () => {
  const event = view({})!
  expect(eventWords(event, 'en')).toEqual({ name: 'Class', label: 'Kuharska delavnica', text: 'Kuhamo.' })
  expect(eventWords(event, 'de')).toEqual({ name: 'Delavnica', label: 'Kuharska delavnica', text: 'Kuhamo.' })
  expect(eventWords({ name: 'X', texts: {} }, 'it')).toEqual({ name: 'X', label: null, text: null })
})

it('shortens after a whole word', () => {
  expect(shorten('Kratko.', 120)).toBe('Kratko.')
  expect(shorten('ena  dve\ntri', 120)).toBe('ena dve tri')
  expect(shorten('ena dve tri', 8)).toBe('ena dve…')
  expect(shorten('ena dve, tri', 9)).toBe('ena dve…')
  expect(shorten('x'.repeat(130), 120)).toHaveLength(120)
  const long = 'Skupaj bomo kuhali jedi s Krasa in jih na koncu tudi pojedli. '.repeat(5)
  expect(shorten(long, 120).length).toBeLessThanOrEqual(120)
})

it('counts places the Slovenian way', () => {
  expect([1, 2, 3, 5, 101, 102].map(GUEST_HOME_TEXTS.sl.left)).toEqual(['Še 1 prosto mesto', 'Še 2 prosti mesti', 'Še 3 prosta mesta', 'Še 5 prostih mest', 'Še 101 prosto mesto', 'Še 102 prosti mesti'])
})
