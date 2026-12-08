import { expect, it } from 'vitest'
import { voucherPayment } from './payment'

const ORDER = { code: 'PR-2026-12', order_number: 'PR-2026-12', price_cents: 9950, created_at: '2026-12-08T10:00:00Z', pay_until: '2026-12-22' as string | null }

it('pays with the order number', () => {
  expect(voucherPayment(ORDER)).toEqual({ amountCents: 9950, purpose: 'PR-2026-12', reference: 'SI001-2026-12', dueDate: '2026-12-22' })
  // Also when it has a voucher number in the meantime.
  expect(voucherPayment({ ...ORDER, code: 'DM-2026-11' }).reference).toBe('SI001-2026-12')
})
it('a sample can’t be mistaken for a real order', () => expect(voucherPayment({ ...ORDER, order_number: 'VZOREC-PR-2026-12' })).toMatchObject({ purpose: 'VZOREC-PR-2026-12', reference: 'SI009-2026-12' }))
it('orders from before keep their reference', () => expect(voucherPayment({ ...ORDER, code: '#012-2026', order_number: '#012-2026', pay_until: null })).toMatchObject({ purpose: '012-2026', reference: 'SI00012-2026', dueDate: '2026-12-08' }))
it('has no amount without a price', () => expect(voucherPayment({ ...ORDER, price_cents: null }).amountCents).toBeNull())
