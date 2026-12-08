/** The rules for voucher statuses (#69). The trigger guard_voucher() in the database has the same ones; change both together. */

export const VOUCHER_STATUSES = ['awaiting_payment', 'paid', 'gift', 'redeemed', 'void'] as const
export type VoucherStatus = (typeof VOUCHER_STATUSES)[number]

export const VOUCHER_ACTIONS = ['mark_paid', 'redeem', 'void'] as const
export type VoucherAction = (typeof VOUCHER_ACTIONS)[number]

const ALLOWED: Record<VoucherStatus, VoucherAction[]> = {
  awaiting_payment: ['mark_paid', 'void'],
  paid: ['redeem', 'void'],
  gift: ['redeem', 'void'],
  redeemed: [],
  void: [],
}

/** What staff may do with a voucher now. Redeemed and Void are final. */
export const voucherActions = (status: VoucherStatus) => ALLOWED[status]

const NEXT: Record<VoucherAction, VoucherStatus> = { mark_paid: 'paid', redeem: 'redeemed', void: 'void' }
export const voucherStatusAfter = (action: VoucherAction) => NEXT[action]

/** A paid voucher is cancelled instead: its number must stay in the books. Samples can always go. */
export const DELETABLE: VoucherStatus[] = ['awaiting_payment', 'gift']
export const canDeleteVoucher = ({ status, is_practice }: { status: VoucherStatus; is_practice: boolean }) => is_practice || DELETABLE.includes(status)

/** Names, address and dedication. What was bought can change only before the payment. */
export const canEditVoucher = (status: VoucherStatus) => status !== 'redeemed' && status !== 'void'

/** After the date a voucher can still be redeemed; the date is a guide (client, 14 Nov 2026). */
export const isPastValidity = ({ status, expires_at }: { status: VoucherStatus; expires_at: string | null }, now = new Date()) =>
  (status === 'paid' || status === 'gift') && !!expires_at && Date.parse(expires_at) < now.getTime()

/** The emails that fit a voucher now, for "Send again". After it is used or cancelled there are none. */
export const voucherMessages = (status: string) =>
  status === 'awaiting_payment' ? ({ guest: 'voucher_ordered', owner: 'owner_voucher_ordered' } as const)
  : status === 'paid' ? ({ guest: 'voucher_ready', owner: 'owner_voucher_paid' } as const)
  : null
