import { expect, it } from 'vitest'
import { signupLabel, type Signup } from './signups'

const PAID = '2026-12-07T10:00:00Z'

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
])('%j, free event: %s → %s', (values, isFree, label) => {
  expect(signupLabel({ state: 'held', payment_method: 'bank_transfer', paid_at: null, checked_in_at: null, ...values }, isFree).label).toBe(label)
})
