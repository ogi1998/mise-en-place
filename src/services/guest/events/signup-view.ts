import { signupPayment } from '@/services/manager/events/payment'
import { eventPeriod } from '@/services/manager/events/status'
import type { GuestEvent } from './view'

/** The private link stops working this long after the event. */
const LINK_DAYS = 30

const TOKEN = /^[0-9a-f]{64}$/
export const isSignupToken = (value: string) => TOKEN.test(value)

/** Where a guest sees their signup. The token is the only key, so treat the address like a password. */
export const signupPath = (token: string) => `/s/${token}`

export type SignupView =
  | { state: 'gone' }
  | { state: 'invalid'; reason: 'hold_ended' | 'event_cancelled' | 'signup_cancelled'; isPaid: boolean; facts: SignupFacts }
  | { state: 'waiting'; facts: SignupFacts }
  /** due null: no last day (staff added the guest). */
  | { state: 'held' | 'confirmed_unpaid'; payment: { amountCents: number; purpose: string; reference: string; dueDate: string | null }; payerName: string; facts: SignupFacts }
  | { state: 'confirmed_invoice' | 'confirmed'; isPaid: boolean; facts: SignupFacts }

type SignupFacts = {
  reference: string
  places: number
  amountCents: number
  event: Pick<GuestEvent, 'name' | 'texts'> & { date: string | null; time: string | null }
}

type SignupRow = {
  reference: string
  name: string
  places: number
  state: string
  payment_method: string
  amount_cents: number
  paid_at: string | null
  hold_expires_at: string | null
  arrival_time: string | null
}

type EventRow = { kind: string; name: string; status: string; date: string | null; time_start: string | null; time_end: string | null }

/** What the private link shows right now. Works from the saved state, plus the clock for a hold that has just run out. */
export function signupView(signup: SignupRow, event: EventRow, texts: GuestEvent['texts'], now: Date): SignupView {
  const { end } = eventPeriod({ ...event, kind: 'standalone', valid_until: null })
  if (end && now.getTime() > end.getTime() + LINK_DAYS * 86_400_000) return { state: 'gone' }

  const isPaid = !!signup.paid_at
  const facts: SignupFacts = {
    reference: signup.reference,
    places: signup.places,
    amountCents: signup.amount_cents,
    event: { name: event.name, texts, date: event.date, time: (signup.arrival_time ?? event.time_start)?.slice(0, 5) ?? null },
  }

  if (event.status === 'cancelled') return { state: 'invalid', reason: 'event_cancelled', isPaid, facts }
  if (signup.state === 'cancelled') return { state: 'invalid', reason: 'signup_cancelled', isPaid, facts }
  // The job that expires holds runs every 5 minutes; nobody should pay in between.
  const holdEnded = signup.state === 'held' && !!signup.hold_expires_at && new Date(signup.hold_expires_at) <= now
  if (signup.state === 'expired' || holdEnded) return { state: 'invalid', reason: 'hold_ended', isPaid, facts }
  if (signup.state === 'waiting') return { state: 'waiting', facts }

  if (isPaid || signup.payment_method === 'none') return { state: 'confirmed', isPaid, facts }
  if (signup.state === 'confirmed' && signup.payment_method === 'invoice') return { state: 'confirmed_invoice', isPaid, facts }
  return { state: signup.state === 'held' ? 'held' : 'confirmed_unpaid', payment: signupPayment(signup), payerName: signup.name, facts }
}
