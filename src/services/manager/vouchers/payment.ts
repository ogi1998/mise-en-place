import { dateOf } from '@/lib/dates'
import { si00Reference } from '@/lib/payments/upn-qr'
import type { Voucher } from './types'

/** 'PR-2026-12' → 'SI00 1-2026-12', so vouchers have their own kind of reference; samples start with 9. Orders from before #69 keep theirs. */
const orderReference = (number: string) => si00Reference(number.replace(/^PR-/, '1-').replace(/^VZOREC-PR-/, '9-'))

/** Payment details of a voucher order. Only value vouchers have a price for now; the others get one with the settings (#69, part 2). */
export function voucherPayment(voucher: Pick<Voucher, 'code' | 'order_number' | 'type' | 'amount' | 'created_at'>) {
  const number = voucher.order_number ?? voucher.code
  const hasPrice = voucher.type === 'value' && !!voucher.amount
  return {
    amountCents: hasPrice ? Math.round(voucher.amount! * 100) : null,
    purpose: number.replace('#', ''),
    reference: orderReference(number),
    dueDate: dateOf(voucher.created_at), // the day of the order, as in the client's current voucher system
  }
}
