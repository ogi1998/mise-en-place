import type { VoucherStatus } from '@/lib/vouchers'

/** The private link stops working this long after the validity ends or the order was cancelled. */
const LINK_DAYS = 30

const TOKEN = /^[0-9a-f]{64}$/
export const isVoucherToken = (value: string) => TOKEN.test(value)

/** Where a guest sees their order and later the voucher. The token is the only key, so treat the address like a password. */
export const voucherPath = (token: string) => `/v/${token}`

export type TicketState = 'awaiting_payment' | 'paid' | 'redeemed' | 'void'

type Row = { status: string; expires_at: string | null; voided_at: string | null; erased_at: string | null }

/** What the private link shows now; expired: only how to reach the restaurant; null = as if it never existed. */
export function ticketState({ status, expires_at, voided_at, erased_at }: Row, now: Date): TicketState | 'expired' | null {
  if (erased_at) return null
  const end = status === 'void' ? voided_at : expires_at
  if (end && now.getTime() > Date.parse(end) + LINK_DAYS * 86_400_000) return 'expired'
  return status === 'gift' ? 'paid' : (status as Exclude<VoucherStatus, 'gift'>)
}
