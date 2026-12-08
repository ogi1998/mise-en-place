import { expect, it } from 'vitest'
import { voucherPayment } from './payment'

const ORDER = { code: 'PR-2026-12', order_number: 'PR-2026-12', type: 'value' as const, amount: 99.5, created_at: '2026-12-08T10:00:00Z' }

it('pays with the order number', () => {
  expect(voucherPayment(ORDER)).toEqual({ amountCents: 9950, purpose: 'PR-2026-12', reference: 'SI001-2026-12', dueDate: '2026-12-08' })
  // Also when it has a voucher number in the meantime.
  expect(voucherPayment({ ...ORDER, code: 'DM-2026-11' }).reference).toBe('SI001-2026-12')
})
it('a sample can’t be mistaken for a real order', () => expect(voucherPayment({ ...ORDER, order_number: 'VZOREC-PR-2026-12' })).toMatchObject({ purpose: 'VZOREC-PR-2026-12', reference: 'SI009-2026-12' }))
it('orders from before keep their reference', () => expect(voucherPayment({ ...ORDER, code: '#012-2026', order_number: '#012-2026' })).toMatchObject({ purpose: '012-2026', reference: 'SI00012-2026' }))
it('has no amount without a price', () => expect(voucherPayment({ ...ORDER, type: 'wine_pairing', amount: null }).amountCents).toBeNull())
