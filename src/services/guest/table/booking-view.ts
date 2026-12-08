import { NOT_PAID } from '@/lib/bookings'
import { dateOf } from '@/lib/dates'

/** The private link stops working this long after the booking. */
const LINK_DAYS = 30

const TOKEN = /^[0-9a-f]{64}$/
export const isBookingToken = (value: string) => TOKEN.test(value)

/** Where a guest sees and cancels their booking. The token is the only key, so treat the address like a password. */
export const bookingPath = (token: string) => `/b/${token}`

/** What guests can still cancel themselves; the route asks the database for the same. */
export const GUEST_CAN_CANCEL = ['requested', 'awaiting_payment', 'confirmed']

export type BookingView = { state: 'requested' | 'awaiting_payment' | 'confirmed' | 'declined' | 'cancelled' | 'unpaid' | 'over'; canCancel: boolean }

type Row = { status: string; start_time: string; erased_at: string | null; payment_due_at: string | null; cancellation_reason: string | null }

/** What the private link shows now; null = nothing any more. */
export function bookingView({ status, start_time, erased_at, payment_due_at, cancellation_reason }: Row, now: Date): BookingView | null {
  const start = Date.parse(start_time)
  if (erased_at || now.getTime() > start + LINK_DAYS * 86_400_000) return null
  // The job that cancels unpaid bookings runs every 5 minutes; nobody should pay in between.
  const isTooLate = status === 'awaiting_payment' && !!payment_due_at && Date.parse(payment_due_at) <= now.getTime()
  if (isTooLate || (status === 'cancelled' && cancellation_reason === NOT_PAID)) return { state: 'unpaid', canCancel: false }
  if (status === 'declined' || status === 'cancelled') return { state: status, canCancel: false }
  // A request nobody answered is over with its day too. Guests are never told that they are a no-show.
  if (status === 'no_show' || dateOf(start_time) < dateOf(now)) return { state: 'over', canCancel: false }
  return { state: status === 'requested' || status === 'awaiting_payment' ? status : 'confirmed', canCancel: GUEST_CAN_CANCEL.includes(status) && now.getTime() < start }
}
