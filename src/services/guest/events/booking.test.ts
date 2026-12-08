import { describe, expect, it } from 'vitest'
import { eventSignupSchema, type EventSignupInput } from '@/schemas/guest/event-signup'
import { bookableEvent, guestSignup, type BookableRow } from './booking'

const NOW = new Date('2026-12-10T12:00:00+01:00')
const ROW: BookableRow = {
  id: 'e', kind: 'standalone', status: 'published', name: 'Delavnica', date: '2026-12-20', time_start: '19:00:00', time_end: '22:00:00', valid_until: null,
  capacity: 10, signups_closed: false, closes_hours: 24, is_public: true, price_mode: 'person', price_cents: 4500, taken: 4, texts: {},
  waiting_list: true, courses: null, arrival_times: [], payment_days: 3, pictures: [], min_places: 1, max_places: 8,
}
const INPUT: EventSignupInput = { intent: 'book', first_name: 'Ana', last_name: 'Kovač', phone: '041 123 456', note: null, places: 2, arrival_time: null, language: 'de', consent: true }

const offer = (changes: Partial<BookableRow>, canPay = true) => bookableEvent({ ...ROW, ...changes }, canPay, NOW)
const signup = (input: Partial<EventSignupInput> = {}, changes: Partial<BookableRow> = {}) => {
  const row = { ...ROW, ...changes }
  return guestSignup({ ...INPUT, ...input }, 'ana@example.com', bookableEvent(row, true, NOW)!, row, NOW)
}

describe('what is on offer', () => {
  it.each<[string, Partial<BookableRow>, string]>([
    ['places are free', {}, 'book'],
    ['no limit', { capacity: null }, 'book'],
    ['full, with a waiting list', { taken: 10 }, 'wait'],
    ['full, without one', { taken: 10, waiting_list: false }, 'full'],
    ['fewer places than one booking needs', { taken: 9, min_places: 2 }, 'wait'],
    ['closed by staff', { signups_closed: true }, 'wait'],
    ['deadline passed', { date: '2026-12-11', time_start: '12:00' }, 'closed'],
    ['deadline passed and full: no waiting list any more', { date: '2026-12-11', time_start: '12:00', taken: 10 }, 'closed'],
  ])('%s → %s', (_, changes, expected) => expect(offer(changes)?.offer).toBe(expected))

  it('a paid event needs bank details, a free one doesn’t', () => {
    expect(offer({}, false)?.offer).toBe('contact')
    expect(offer({ price_mode: 'free', price_cents: null }, false)?.offer).toBe('book')
  })

  it('nothing for what guests must not see', () => {
    for (const changes of [{ status: 'draft' }, { status: 'cancelled' }, { is_public: false }, { kind: 'package' }, { date: '2026-12-09' }] as const) expect(offer(changes)).toBeNull()
  })

  it('places per booking, at most what is left', () => {
    expect(offer({ min_places: 2, max_places: 6 })).toMatchObject({ minPlaces: 2, maxPlaces: 6 })
    expect(offer({ taken: 7 })).toMatchObject({ maxPlaces: 3 })
    expect(offer({ taken: 10, max_places: 6 })).toMatchObject({ offer: 'wait', maxPlaces: 6 })
  })

  it('until when to sign up and to pay', () => {
    expect(offer({})).toMatchObject({ deadline: '2026-12-19T18:00:00.000Z', payUntil: '2026-12-13' })
    expect(offer({ price_mode: 'free' })).toMatchObject({ payUntil: null })
  })
})

describe('a signup', () => {
  it('paid: held until the end of the last day, with the event’s price', () => {
    expect(signup()).toMatchObject({ name: 'Ana Kovač', state: 'held', payment_method: 'bank_transfer', amount_cents: 9000, hold_expires_at: '2026-12-13T22:59:59.999Z', consent_at: NOW.toISOString() })
  })

  it('free: confirmed at once', () => {
    expect(signup({}, { price_mode: 'free', price_cents: null })).toMatchObject({ state: 'confirmed', payment_method: 'none', amount_cents: 0, hold_expires_at: null })
  })

  it('waiting: nothing held, the price is remembered', () => {
    expect(signup({ intent: 'wait' }, { taken: 10 })).toMatchObject({ state: 'waiting', amount_cents: 9000, hold_expires_at: null })
  })

  it.each<[string, Partial<EventSignupInput>, Partial<BookableRow>]>([
    ['booking when it has just filled up', {}, { taken: 10 }],
    ['more places than are left', { places: 3 }, { taken: 8 }],
    ['fewer than one booking needs', { places: 1 }, { min_places: 2 }],
    ['more than one booking may take', { places: 5 }, { max_places: 4 }],
    ['waiting while places are free', { intent: 'wait' }, {}],
    ['after the deadline', {}, { date: '2026-12-11', time_start: '12:00' }],
    ['another arrival time', { arrival_time: '20:00' }, { arrival_times: ['18:00:00', '19:00:00'] }],
  ])('refuses %s', (_, input, changes) => expect(signup(input, changes)).toBeNull())

  it('takes the first arrival time when none was chosen', () => {
    expect(signup({}, { arrival_times: ['18:00:00', '19:00:00'] })?.arrival_time).toBe('18:00')
    expect(signup({ arrival_time: '19:00' }, { arrival_times: ['18:00:00', '19:00:00'] })?.arrival_time).toBe('19:00')
  })
})

describe('the form', () => {
  const valid = (changes: Record<string, unknown>) => eventSignupSchema.safeParse({ ...INPUT, ...changes }).success
  it('accepts a normal guest', () => expect([valid({}), valid({ note: ' ' }), valid({ phone: '+386 41 123 456' })]).toEqual([true, true, true]))
  it.each([
    [{ consent: false }], [{ consent: undefined }], [{ first_name: '' }], [{ last_name: 'http://x.si' }], [{ email: 'someone@else.si' }], [{ phone: '' }], [{ places: 0 }], [{ places: 9 }], [{ places: 1.5 }],
    [{ note: 'x'.repeat(2001) }], [{ intent: 'free' }], [{ amount_cents: 1 }], [{ state: 'confirmed' }], [{ language: 'fr' }],
  ])('refuses %j', (changes) => expect(valid(changes)).toBe(false))
})
