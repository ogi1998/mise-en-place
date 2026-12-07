import { describe, expect, it } from 'vitest'
import { isSignupToken, signupView } from './signup-view'

const NOW = new Date('2026-12-10T12:00:00+01:00')
const SIGNUP = {
  reference: 'T-2026-0042', name: 'Ana Kovač', places: 2, state: 'held', payment_method: 'bank_transfer', amount_cents: 9000,
  paid_at: null as string | null, hold_expires_at: '2026-12-13T22:59:59.999Z' as string | null, arrival_time: null as string | null,
}
const EVENT = { kind: 'standalone', name: 'Delavnica', status: 'published', date: '2026-12-20' as string | null, time_start: '19:00:00', time_end: '01:00:00' }
const PAID = '2026-12-09T10:00:00Z'
const view = (signup: Partial<typeof SIGNUP> = {}, event: Partial<typeof EVENT> = {}, now = NOW) => signupView({ ...SIGNUP, ...signup }, { ...EVENT, ...event }, {}, now)

describe('the private link shows', () => {
  it('how to pay for a held place, until the hold ends', () => {
    expect(view()).toEqual({
      state: 'held', payerName: 'Ana Kovač',
      payment: { amountCents: 9000, purpose: 'Prijava T-2026-0042', reference: 'SI002026-0042', dueDate: '2026-12-13' },
      facts: { reference: 'T-2026-0042', places: 2, amountCents: 9000, event: { name: 'Delavnica', texts: {}, date: '2026-12-20', time: '19:00' } },
    })
  })

  it.each<[string, Partial<typeof SIGNUP>, Partial<typeof EVENT>, object]>([
    ['confirmed and paid', { state: 'confirmed', paid_at: PAID }, {}, { state: 'confirmed', isPaid: true }],
    ['confirmed and free', { state: 'confirmed', payment_method: 'none', amount_cents: 0 }, {}, { state: 'confirmed', isPaid: false }],
    ['added by staff, transfer open', { state: 'confirmed', hold_expires_at: null }, {}, { state: 'confirmed_unpaid', payment: { dueDate: null } }],
    ['added by staff, invoice open', { state: 'confirmed', payment_method: 'invoice' }, {}, { state: 'confirmed_invoice' }],
    ['waiting', { state: 'waiting' }, {}, { state: 'waiting' }],
    ['expired', { state: 'expired' }, {}, { state: 'invalid', reason: 'hold_ended', isPaid: false }],
    ['paid too late', { state: 'expired', paid_at: PAID }, {}, { state: 'invalid', reason: 'hold_ended', isPaid: true }],
    ['a hold that ended before the job ran', { hold_expires_at: '2026-12-10T10:59:00Z' }, {}, { state: 'invalid', reason: 'hold_ended' }],
    ['cancelled by staff', { state: 'cancelled' }, {}, { state: 'invalid', reason: 'signup_cancelled' }],
    ['event cancelled', { state: 'cancelled', paid_at: PAID }, { status: 'cancelled' }, { state: 'invalid', reason: 'event_cancelled', isPaid: true }],
    ['the guest’s own arrival time', { arrival_time: '20:30:00' }, {}, { facts: { event: { time: '20:30' } } }],
  ])('%s', (_, signup, event, expected) => expect(view(signup, event)).toMatchObject(expected))

  it('never asks for money except for an open bank transfer', () => {
    for (const state of ['waiting', 'expired', 'cancelled']) expect(view({ state })).not.toHaveProperty('payment')
    expect(view({}, { status: 'cancelled' })).not.toHaveProperty('payment')
    expect(view({ paid_at: PAID, state: 'confirmed' })).not.toHaveProperty('payment')
  })

  it('nothing about the signup 30 days after the event', () => {
    expect(view({}, {}, new Date('2027-01-20T00:59:00+01:00'))).not.toEqual({ state: 'gone' })
    expect(view({}, {}, new Date('2027-01-20T01:01:00+01:00'))).toEqual({ state: 'gone' })
  })
})

it('accepts only real tokens', () => {
  expect(isSignupToken('a1'.repeat(32))).toBe(true)
  for (const token of ['', 'a1'.repeat(31), 'A1'.repeat(32), `${'a1'.repeat(31)}%2`, '../'.repeat(22)]) expect(isSignupToken(token)).toBe(false)
})
