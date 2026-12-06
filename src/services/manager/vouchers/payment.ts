import { dateOf } from '@/lib/dates'
import { si00Reference } from '@/lib/payments/upn-qr'
import type { Voucher } from './types'

/** Payment details of a voucher order. Only value vouchers have a price for now; the others get one in #69. */
export function voucherPayment(voucher: Pick<Voucher, 'code' | 'type' | 'amount' | 'created_at'>, currency: string) {
  const hasPrice = voucher.type === 'value' && !!voucher.amount && currency === 'EUR' // UPN is euro only
  return {
    amountCents: hasPrice ? Math.round(voucher.amount! * 100) : null,
    purpose: `Darilni bon ${voucher.code.replace('#', '')}`,
    reference: si00Reference(voucher.code),
    dueDate: dateOf(voucher.created_at), // the day of the order, as in the client's current voucher system
  }
}
