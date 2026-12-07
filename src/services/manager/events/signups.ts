import type { SupabaseClient } from '@supabase/supabase-js'
import type { ChipTone } from '@/components/ui/Chip'
import { addDays, dateOf, dayEnd } from '@/lib/dates'
import type { SignupAction, SignupInput } from '@/schemas/manager/signups'
import type { Database } from '@/types/supabase'
import { eventPeriod, eventStatus } from './status'
import type { EventWithTotals } from './types'

type Row = Database['public']['Tables']['event_signups']['Row']

export type Signup = Pick<
  Row,
  | 'id' | 'event_id' | 'reference' | 'name' | 'email' | 'phone' | 'note' | 'language' | 'places' | 'arrival_time'
  | 'amount_cents' | 'hold_expires_at' | 'paid_at' | 'checked_in_at' | 'access_token' | 'erased_at'
> & {
  state: 'held' | 'confirmed' | 'waiting' | 'expired' | 'cancelled'
  payment_method: SignupInput['payment_method']
}

export const SIGNUP_COLUMNS = 'id, event_id, reference, name, email, phone, note, language, places, arrival_time, amount_cents, hold_expires_at, paid_at, checked_in_at, access_token, erased_at, state, payment_method'

/** Oldest first, which is also the order of the waiting list; null when they could not be loaded. */
export async function getSignups(supabase: SupabaseClient<Database>, eventId: string): Promise<Signup[] | null> {
  const { data, error } = await supabase
    .from('event_signups')
    .select(SIGNUP_COLUMNS)
    .eq('event_id', eventId)
    .order('created_at')
    .order('id')
  if (error) console.error('[getSignups]', error)
  return error ? null : (data as Signup[])
}

/** One word on where a signup stands. `isFree`: the event costs nothing, so there is nothing to pay or waive. */
export function signupLabel(signup: Pick<Signup, 'state' | 'payment_method' | 'paid_at' | 'checked_in_at'>, isFree: boolean): { label: string; tone: ChipTone } {
  // Cancelling refunds nobody by itself, so staff must see who has paid.
  if (signup.state === 'cancelled' || signup.state === 'expired') {
    if (signup.paid_at) return { label: 'Paid, refund', tone: 'risk' }
    return { label: signup.state === 'expired' ? 'Not paid in time' : 'Cancelled', tone: 'neutral' }
  }
  if (signup.state === 'waiting') return { label: 'Waiting', tone: 'wait' }
  if (signup.checked_in_at) return { label: 'Checked in', tone: 'seat' }
  if (signup.payment_method === 'none') return isFree ? { label: 'Signed up', tone: 'ok' } : { label: 'No charge', tone: 'ok' }
  return signup.paid_at ? { label: 'Paid', tone: 'ok' } : { label: 'Awaiting payment', tone: 'wait' }
}

// ─── What staff may do (#55); the panel shows only this, and the server checks it again ─────────────────────────────

type RuleEvent = Pick<
  EventWithTotals,
  'kind' | 'status' | 'date' | 'time_start' | 'time_end' | 'valid_until' | 'capacity' | 'signups_closed' | 'closes_hours' | 'taken'
>

/** Also drafts, private events and after the deadline, but not once it has started. */
export function canAddGuest(event: RuleEvent, now: Date): boolean {
  const { start } = eventPeriod(event)
  return event.kind !== 'package' && event.status !== 'cancelled' && eventStatus(event, now) !== 'past' && (!start || now < start)
}

/** `firstWaitingId`: who is next on the waiting list. Nobody behind them can be moved, even if fewer places would do. */
export function signupActions(signup: Signup, event: RuleEvent, firstWaitingId: string | null, now: Date): SignupAction[] {
  const status = eventStatus(event, now)
  const { start, end } = eventPeriod(event)
  const isTaken = signup.state === 'held' || signup.state === 'confirmed'
  const owes = signup.payment_method !== 'none' && !signup.paid_at
  // The whole day, and after midnight until it ends.
  const isOn = status !== 'cancelled'
  const isEventDay = event.date === dateOf(now) || (!!start && !!end && start <= now && now < end)

  const allowed: Record<SignupAction, boolean> = {
    // Invoices are often paid after the event.
    mark_paid: isOn && isTaken && owes,
    check_in: signup.state === 'confirmed' && !owes && !signup.checked_in_at && event.status === 'published' && isEventDay,
    give_place: signup.state === 'waiting' && signup.id === firstWaitingId && status === 'open'
      && (event.capacity === null || event.taken + signup.places <= event.capacity),
    cancel: isOn && (isTaken || signup.state === 'waiting') && status !== 'past',
    // Bank transfers don't report themselves: staff see the money on the account and say so here.
    paid_too_late: (signup.state === 'expired' || signup.state === 'cancelled') && owes,
  }
  return (Object.keys(allowed) as SignupAction[]).filter((action) => allowed[action])
}

/** Until the end of the last day to pay, but never past the start of the event. */
export function holdUntil(event: RuleEvent & { payment_days: number }, now: Date): Date {
  const lastDay = dayEnd(addDays(dateOf(now), event.payment_days))
  const { start } = eventPeriod(event)
  return start && start < lastDay ? start : lastDay
}

/** The columns an action changes. */
export function signupChanges(action: SignupAction, signup: Signup, event: RuleEvent & { payment_days: number }, now: Date) {
  const at = now.toISOString()
  switch (action) {
    case 'mark_paid': return { state: 'confirmed', paid_at: at, hold_expires_at: null }
    case 'paid_too_late': return { paid_at: at }
    case 'check_in': return { checked_in_at: at }
    case 'cancel': return { state: 'cancelled', hold_expires_at: null }
    case 'give_place': return signup.payment_method === 'none'
      ? { state: 'confirmed' }
      : { state: 'held', hold_expires_at: holdUntil(event, now).toISOString() }
  }
}

type PricedEvent = Pick<EventWithTotals, 'kind' | 'price_mode' | 'price_cents' | 'arrival_times'>

/** Without a price there is nothing to pay yet. */
export function paymentChoices(event: PricedEvent): SignupInput['payment_method'][] {
  return event.price_mode === 'free' || !event.price_cents ? ['none'] : ['bank_transfer', 'invoice', 'none']
}

/** A guest added by staff: confirmed at once, the payment may stay open. null when the choices don't fit the event. */
export function addedSignup(input: SignupInput, event: PricedEvent) {
  if (!paymentChoices(event).includes(input.payment_method)) return null
  const arrivals = event.arrival_times.map((time) => time.slice(0, 5))
  const arrival_time = input.arrival_time ?? arrivals[0] ?? null
  if (arrival_time && !arrivals.includes(arrival_time)) return null
  return {
    name: input.name,
    email: input.email || null,
    phone: input.phone || null,
    note: input.note || null,
    language: input.language,
    places: input.places,
    arrival_time,
    payment_method: input.payment_method,
    amount_cents: input.payment_method === 'none' ? 0 : input.places * (event.price_cents ?? 0),
    state: 'confirmed' as const,
  }
}
