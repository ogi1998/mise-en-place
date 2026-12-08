import { expect, it } from 'vitest'
import { isVoucherToken, ticketState } from './ticket'

const state = (status: string, now: string, changes = {}) => ticketState({ status, expires_at: '2027-06-08T21:59:59Z', voided_at: null, erased_at: null, ...changes }, new Date(now))

it('shows where the voucher stands', () => {
  expect(state('awaiting_payment', '2026-12-08T10:00:00Z', { expires_at: null })).toBe('awaiting_payment')
  expect(['paid', 'gift', 'redeemed'].map((status) => state(status, '2026-12-09T10:00:00Z'))).toEqual(['paid', 'paid', 'redeemed'])
})
it('ends 30 days after the validity or the cancellation, and when the guest is erased', () => {
  expect(state('paid', '2027-07-08T21:00:00Z')).toBe('paid')
  expect(state('paid', '2027-07-08T22:00:00Z')).toBe('expired')
  const voided_at = '2026-12-08T10:00:00Z'
  expect([state('void', '2027-01-07T09:00:00Z', { voided_at }), state('void', '2027-01-07T11:00:00Z', { voided_at })]).toEqual(['void', 'expired'])
  expect(state('paid', '2026-12-09T10:00:00Z', { erased_at: '2026-12-09T09:00:00Z' })).toBeNull()
})
it('knows its tokens', () => expect([isVoucherToken('a'.repeat(64)), isVoucherToken('a'.repeat(63))]).toEqual([true, false]))
