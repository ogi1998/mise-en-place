import 'server-only'
import { LANGUAGES, toLanguage } from '@/lib/i18n/languages'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { eventCancelled, onWaitingList, ownerNewSignup, ownerPaymentTooLate, ownerPlaceFree, ownerTellThemYourself, paymentTooLate, placeHeld, signedUp, type EventMessageData, type SignupMessageData } from './event-content'
import type { EmailContent } from './layout'
import { sendMessage, type MessageType } from './send'

/** Messages about events, one function per occasion; see notify.ts. Those for one guest return whether the email went out. */

const RESTAURANT = `id, name, email, notify_events, ${BUSINESS_COLUMNS}` as const
const EVENT = 'id, name, texts, date, time_start' as const

type EventRow = { id: string; name: string; texts: unknown; date: string | null; time_start: string | null }

function eventData({ texts, ...event }: EventRow): EventMessageData {
  const saved = (texts ?? {}) as Partial<Record<string, { name?: string }>>
  return { ...event, names: Object.fromEntries(LANGUAGES.map((language) => [language, saved[language]?.name])) }
}

async function loadSignup(signupId: string) {
  const { data, error } = await createAdminSupabaseClient()
    .from('event_signups')
    .select(`state, reference, name, email, phone, note, language, places, amount_cents, paid_at, hold_expires_at, arrival_time, access_token, events(${EVENT}), restaurants(${RESTAURANT})` as const)
    .eq('id', signupId)
    .single()
  if (error || !data?.events || !data.restaurants) {
    console.error('[messages] signup not found', signupId, error)
    return null
  }
  const { events, restaurants: restaurant, state, ...row } = data
  const signup: SignupMessageData = { ...row, language: toLanguage(row.language), event: eventData(events) }
  return { signup, restaurant, state }
}

type Loaded = NonNullable<Awaited<ReturnType<typeof loadSignup>>>

async function toGuest({ signup, restaurant }: Loaded, signupId: string, type: MessageType, content: EmailContent): Promise<boolean> {
  if (!signup.email) return false
  return await sendMessage({ restaurant, signupId, audience: 'guest', type, to: signup.email, language: signup.language, content }) === 'sent'
}

async function toOwner(restaurant: Loaded['restaurant'], type: MessageType, content: EmailContent, signupId?: string, replyTo?: string | null) {
  if (!restaurant.email || !restaurant.notify_events) return
  await sendMessage({ restaurant, signupId, audience: 'owner', type, to: restaurant.email, language: 'sl', replyTo, content })
}

/** A guest signed up themselves: their own message by state, and the owner's notice. */
export async function notifyNewSignup(signupId: string) {
  const loaded = await loadSignup(signupId)
  if (!loaded) return
  const { signup, restaurant, state } = loaded
  if (state !== 'held' && state !== 'confirmed' && state !== 'waiting') return
  const informed = await {
    held: () => toGuest(loaded, signupId, 'event_place_held', placeHeld(signup, getPayee(restaurant))),
    confirmed: () => toGuest(loaded, signupId, 'event_signed_up', signedUp(signup)),
    waiting: () => toGuest(loaded, signupId, 'event_waiting', onWaitingList(signup)),
  }[state]()
  await toOwner(restaurant, 'owner_event_signup', ownerNewSignup(signup, state, informed), signupId, signup.email)
}

/** A place is held for a bank transfer. */
export async function notifyPlaceHeld(signupId: string): Promise<boolean> {
  const loaded = await loadSignup(signupId)
  return !!loaded && toGuest(loaded, signupId, 'event_place_held', placeHeld(loaded.signup, getPayee(loaded.restaurant)))
}

/** A place is confirmed and costs nothing. */
export async function notifySignedUp(signupId: string): Promise<boolean> {
  const loaded = await loadSignup(signupId)
  return !!loaded && toGuest(loaded, signupId, 'event_signed_up', signedUp(loaded.signup))
}

export async function notifyPaymentTooLate(signupId: string): Promise<boolean> {
  const loaded = await loadSignup(signupId)
  if (!loaded) return false
  const informed = await toGuest(loaded, signupId, 'event_payment_too_late', paymentTooLate(loaded.signup))
  await toOwner(loaded.restaurant, 'owner_event_payment_too_late', ownerPaymentTooLate(loaded.signup, informed), signupId, loaded.signup.email)
  return informed
}

/** To everyone whose signup was cancelled with the event, one after the other; the owner hears whom it didn't reach. */
export async function notifyEventCancelled(signupIds: string[]) {
  const missed: Loaded[] = []
  for (const signupId of signupIds) {
    const loaded = await loadSignup(signupId)
    if (loaded && !await toGuest(loaded, signupId, 'event_cancelled', eventCancelled(loaded.signup))) missed.push(loaded)
  }
  if (missed.length) await toOwner(missed[0].restaurant, 'owner_event_not_informed', ownerTellThemYourself(missed[0].signup.event, missed.map(({ signup }) => signup)))
}

/** Holds ran out on this event; only worth a message while someone is waiting and it hasn't taken place. */
export async function notifyPlaceFree(eventId: string, freed: number) {
  const supabase = createAdminSupabaseClient()
  const [{ data: event, error }, { data: first }] = await Promise.all([
    supabase.from('events').select(`${EVENT}, status, restaurants(${RESTAURANT})` as const).eq('id', eventId).single(),
    supabase.from('event_signups').select('name, places').eq('event_id', eventId).eq('state', 'waiting').order('created_at').order('id').limit(1).maybeSingle(),
  ])
  if (error || !event?.restaurants) return console.error('[messages] event not found', eventId, error)
  if (!first || event.status !== 'published') return
  const { restaurants, id, name, texts, date, time_start } = event
  await toOwner(restaurants, 'owner_event_place_free', ownerPlaceFree(eventData({ id, name, texts, date, time_start }), freed, first))
}
