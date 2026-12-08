import { dateOf } from '@/lib/dates'
import { si00Reference } from '@/lib/payments/upn-qr'
import type { Voucher } from './types'

/** 'PR-2026-12' → 'SI00 1-2026-12', so vouchers have their own kind of reference; samples start with 9. Orders from before #69 keep theirs. */
const orderReference = (number: string) => si00Reference(number.replace(/^PR-/, '1-').replace(/^VZOREC-PR-/, '9-'))

/** Payment details of a voucher order. Menus that staff added by hand have no price until #74. */
export function voucherPayment(voucher: Pick<Voucher, 'code' | 'order_number' | 'price_cents' | 'created_at'>) {
  const number = voucher.order_number ?? voucher.code
  return {
    amountCents: voucher.price_cents,
    purpose: number.replace('#', ''),
    reference: orderReference(number),
    // The day of the order (client, 8 Dec 2026). The order itself stays open longer: pay_until.
    dueDate: dateOf(voucher.created_at),
  }
}
