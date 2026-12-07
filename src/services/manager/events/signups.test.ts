import { describe, expect, it } from 'vitest'
import { signupSchema, type SignupInput } from '@/schemas/manager/signups'
import { addedSignup, canAddGuest, holdUntil, paymentChoices, signupActions, signupChanges, signupLabel, type Signup } from './signups'

const NOON = new Date('2026-12-10T12:00:00+01:00')
const PAID = '2026-12-07T10:00:00Z'

const EVENT = {
  kind: 'standalone', status: 'published', date: '2026-12-20', time_start: '19:00', time_end: '01:00', valid_until: null, capacity: 10,
  signups_closed: false, closes_hours: 24, taken: 6, payment_days: 3, price_mode: 'person', price_cents: 4500, arrival_times: [] as string[],
} as const
const SIGNUP: Signup = {
  id: 'a', event_id: 'e', reference: 'T-2026-0001', name: 'Ana', email: null, phone: null, note: null, language: 'sl', places: 2, arrival_time: null,
  amount_cents: 9000, hold_expires_at: null, paid_at: null, checked_in_at: null, erased_at: null, access_token: '', state: 'held', payment_method: 'bank_transfer',
}
type EventChanges = Partial<{ [K in keyof typeof EVENT]: unknown }>
const event = (changes: EventChanges = {}) => ({ ...EVENT, ...changes }) as Parameters<typeof holdUntil>[0] & Parameters<typeof addedSignup>[1]
const actions = (signup: Partial<Signup>, changes?: EventChanges, now = NOON, first: string | null = 'a') => signupActions({ ...SIGNUP, ...signup }, event(changes), first, now)

it.each<[Partial<Signup>, boolean, string]>([
  [{ state: 'held' }, false, 'Awaiting payment'],
  [{ state: 'confirmed', payment_method: 'invoice' }, false, 'Awaiting payment'],
  [{ state: 'confirmed', paid_at: PAID }, false, 'Paid'],
  [{ state: 'confirmed', paid_at: PAID, checked_in_at: PAID }, false, 'Checked in'],
  [{ state: 'confirmed', payment_method: 'none' }, false, 'No charge'],
  [{ state: 'confirmed', payment_method: 'none' }, true, 'Signed up'],
  [{ state: 'waiting' }, false, 'Waiting'],
  [{ state: 'cancelled' }, false, 'Cancelled'],
  [{ state: 'cancelled', paid_at: PAID, checked_in_at: PAID }, false, 'Paid, refund'],
  [{ state: 'expired' }, false, 'Not paid in time'],
  [{ state: 'expired', paid_at: PAID }, false, 'Paid, refund'],
])('%j, free event: %s → %s', (values, isFree, label) => expect(signupLabel({ ...SIGNUP, ...values }, isFree).label).toBe(label))

describe('what staff may do', () => {
  it('mark paid: held or confirmed and still owing, also after the event', () => {
    expect(actions({})).toEqual(['mark_paid', 'cancel'])
    expect(actions({ state: 'confirmed', payment_method: 'invoice' }, { date: '2026-12-01' })).toEqual(['mark_paid'])
    for (const signup of [{ state: 'expired' }, { state: 'waiting' }, { state: 'cancelled' }, { state: 'confirmed', paid_at: PAID }, { state: 'confirmed', payment_method: 'none' }] as const) {
      expect(actions(signup)).not.toContain('mark_paid')
    }
  })

  it('check in: once, on the day, for who has nothing left to pay', () => {
    const paid = { state: 'confirmed', paid_at: PAID } as const
    const today = { date: '2026-12-10' }
    expect(actions(paid, today)).toContain('check_in')
    expect(actions({ state: 'confirmed', payment_method: 'none' }, today)).toContain('check_in')
    expect(actions(paid, today, new Date('2026-12-11T00:30:00+01:00'))).toContain('check_in')
    expect(actions(paid, today, new Date('2026-12-11T01:00:00+01:00'))).not.toContain('check_in')
    expect(actions(paid, { date: '2026-12-11' })).not.toContain('check_in')
    expect(actions({ ...paid, checked_in_at: PAID }, today)).not.toContain('check_in')
    expect(actions({ state: 'confirmed', payment_method: 'invoice' }, today)).not.toContain('check_in')
    expect(actions(paid, { ...today, status: 'draft' })).not.toContain('check_in')
  })

  it('give a place: only the first in line, while sign-ups are open and it fits', () => {
    const waiting = { state: 'waiting' } as const
    expect(actions(waiting)).toEqual(['give_place', 'cancel'])
    expect(actions({ ...waiting, places: 4 })).toContain('give_place')
    expect(actions(waiting, { capacity: null })).toContain('give_place')
    expect(actions({ ...waiting, places: 5 })).not.toContain('give_place')
    expect(actions(waiting, {}, NOON, 'someone else')).not.toContain('give_place')
    for (const changes of [{ signups_closed: true }, { date: '2026-12-11', time_start: '11:00' }, { status: 'draft' }]) expect(actions(waiting, changes)).not.toContain('give_place')
  })

  it('on a cancelled event only a late payment', () => {
    for (const state of ['held', 'confirmed', 'waiting'] as const) expect(actions({ state }, { status: 'cancelled' })).toEqual([])
    expect(actions({ state: 'cancelled' }, { status: 'cancelled' })).toEqual(['paid_too_late'])
  })

  it('payment arrived too late: once, for an expired or cancelled signup that had something to pay', () => {
    expect(actions({ state: 'expired' })).toEqual(['paid_too_late'])
    expect(actions({ state: 'expired' }, { date: '2026-12-01' })).toEqual(['paid_too_late'])
    expect(actions({ state: 'expired', paid_at: PAID })).toEqual([])
    expect(actions({ state: 'cancelled', payment_method: 'none' })).toEqual([])
    expect(signupChanges('paid_too_late', SIGNUP, event(), NOON)).toEqual({ paid_at: NOON.toISOString() })
  })

  it('add a guest until it starts, also to drafts and after the deadline', () => {
    const can = (changes: EventChanges, now = NOON) => canAddGuest(event(changes), now)
    expect([can({}), can({ status: 'draft', date: null }), can({ date: '2026-12-10' }), can({ signups_closed: true })]).toEqual([true, true, true, true])
    expect([can({ date: '2026-12-10', time_start: '12:00' }), can({ date: '2026-12-09' }), can({ status: 'cancelled' }), can({ kind: 'package' })]).toEqual([false, false, false, false])
  })
})

describe('changes', () => {
  it('a given place is held until the end of the last day, never past the start', () => {
    expect(holdUntil(event(), NOON).toISOString()).toBe('2026-12-13T22:59:59.999Z')
    expect(holdUntil(event({ date: '2026-12-12' }), NOON).toISOString()).toBe('2026-12-12T18:00:00.000Z')
    expect(signupChanges('give_place', { ...SIGNUP, state: 'waiting' }, event(), NOON)).toEqual({ state: 'held', hold_expires_at: '2026-12-13T22:59:59.999Z' })
  })

  it('a free place is confirmed at once; paying ends the hold', () => {
    expect(signupChanges('give_place', { ...SIGNUP, state: 'waiting', payment_method: 'none' }, event(), NOON)).toEqual({ state: 'confirmed' })
    expect(signupChanges('mark_paid', SIGNUP, event(), NOON)).toEqual({ state: 'confirmed', paid_at: NOON.toISOString(), hold_expires_at: null })
  })
})

describe('a guest added by staff', () => {
  const INPUT: SignupInput = { name: 'Ana', email: '', phone: '', places: 3, note: '', language: 'de', payment_method: 'invoice', arrival_time: null }

  it('is confirmed at once, with the price of today', () => {
    expect(addedSignup(INPUT, event())).toMatchObject({ state: 'confirmed', amount_cents: 13500, email: null, note: null, language: 'de', arrival_time: null })
    expect(addedSignup({ ...INPUT, payment_method: 'none' }, event())).toMatchObject({ amount_cents: 0 })
  })

  it('pays nothing on a free event or one without a price', () => {
    for (const changes of [{ price_mode: 'free' }, { price_cents: null }]) {
      expect(paymentChoices(event(changes))).toEqual(['none'])
      expect(addedSignup(INPUT, event(changes))).toBeNull()
    }
  })

  it('arrives at one of the event’s times', () => {
    const times = event({ arrival_times: ['18:00:00', '19:00:00'] })
    expect(addedSignup(INPUT, times)?.arrival_time).toBe('18:00')
    expect(addedSignup({ ...INPUT, arrival_time: '19:00' }, times)?.arrival_time).toBe('19:00')
    expect(addedSignup({ ...INPUT, arrival_time: '20:00' }, times)).toBeNull()
  })

  it.each<[Record<string, unknown>, boolean]>([
    [{}, true],
    [{ email: ' Ana@Example.com ', phone: '+386 41 123 456' }, true],
    [{ name: '  ' }, false],
    [{ name: 'x'.repeat(151) }, false],
    [{ email: 'ana' }, false],
    [{ phone: 'abc' }, false],
    [{ places: 0 }, false],
    [{ places: 9 }, false],
    [{ places: null }, false],
    [{ note: 'x'.repeat(2001) }, false],
    [{ language: 'fr' }, false],
    [{ state: 'confirmed' }, false],
  ])('%j is valid: %s', (changes, valid) => expect(signupSchema.safeParse({ ...INPUT, ...changes }).success).toBe(valid))
})
