import { dateOf } from '@/lib/dates'
import { si00Reference } from '@/lib/payments/upn-qr'
import type { Voucher } from './types'

/** 'PR-2026-12' → 'SI00 1-2026-12', so vouchers have their own kind of reference; samples start with 9. Orders from before #69 keep theirs. */
const orderReference = (number: string) => si00Reference(number.replace(/^PR-/, '1-').replace(/^VZOREC-PR-/, '9-'))

/** Payment details of a voucher order. Menus that staff added by hand have no price until #74. */
export function voucherPayment(voucher: Pick<Voucher, 'code' | 'order_number' | 'price_cents' | 'created_at' | 'pay_until'>) {
  const number = voucher.order_number ?? voucher.code
  return {
    amountCents: voucher.price_cents,
    purpose: number.replace('#', ''),
    reference: orderReference(number),
    dueDate: voucher.pay_until ?? dateOf(voucher.created_at), // orders from before #70: the day they were placed
  }
}
