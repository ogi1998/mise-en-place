import { formatMoney } from '@/lib/i18n/languages'
import type { StaffBooking } from './types'

type Ordered = Pick<StaffBooking, 'package' | 'package_count' | 'package_cents' | 'paid_at'>

/** '2 × Stay & eat for couples'; null without a package. */
export const packageName = ({ package: ordered, package_count }: Pick<Ordered, 'package' | 'package_count'>) => (ordered && package_count ? `${package_count} × ${ordered.name}` : null)

/** '€360.00, paid', '€360.00, to pay by 12 Dec 2026'; null without a package. Nobody is refunded by the app. */
export function packageMoney({ status, package_cents, paid_at, payment_due_at }: Ordered & { status: string; payment_due_at?: string | null }, date: (value: string) => string): string | null {
  if (package_cents === null) return null
  const isOff = status === 'cancelled' || status === 'declined'
  const state = paid_at ? (isOff ? 'paid, refund' : 'paid')
    : status === 'awaiting_payment' && payment_due_at ? `to pay by ${date(payment_due_at)}`
    : isOff ? null : 'not paid'
  return [formatMoney(package_cents / 100, 'en'), state].filter(Boolean).join(', ')
}
