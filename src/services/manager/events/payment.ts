import { dateOf } from '@/lib/dates'
import { si00Reference } from '@/lib/payments/upn-qr'

/** Bank transfer for a place that is held: emails now, the guest's status page in #58. */
export function signupPayment(signup: { reference: string; amount_cents: number; hold_expires_at: string | null }) {
  return {
    amountCents: signup.amount_cents,
    purpose: `Prijava ${signup.reference}`,
    reference: si00Reference(signup.reference),
    /** The last day to pay; null when the place isn't held. */
    dueDate: signup.hold_expires_at && dateOf(signup.hold_expires_at),
  }
}
