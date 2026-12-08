import { dateOf } from '@/lib/dates'
import type { EventSignupInput } from '@/schemas/guest/event-signup'
import { holdUntil } from '@/services/manager/events/signups'
import { eventPeriod } from '@/services/manager/events/status'
import type { Event } from '@/services/manager/events/types'
import { guestEvent, type GuestEvent, type GuestEventRow } from './view'

/**
 * What a guest can do with an event right now.
 * book: sign up (free) or hold places (paid) · wait: join the waiting list · full: nothing left and no waiting list ·
 * closed: the deadline has passed · contact: it costs money, but the restaurant hasn't set up bank transfers
 */
export type Offer = 'book' | 'wait' | 'full' | 'closed' | 'contact'

/** Everything the event's own page shows. */
export type BookableEvent = GuestEvent & {
  offer: Offer
  timeEnd: string | null
  pictures: string[]
  courses: number | null
  /** Places one signup may take, for what is on offer. */
  minPlaces: number
  maxPlaces: number
  /** 'HH:MM'; more than one = the guest chooses. */
  arrivals: string[]
  /** Instant: until when guests can sign up. */
  deadline: string
  /** 'YYYY-MM-DD': the last day to pay if they book now; null when free. */
  payUntil: string | null
}

export type BookableRow = GuestEventRow & Pick<Event, 'waiting_list' | 'courses' | 'arrival_times' | 'payment_days'> & { pictures: string[]; min_places: number; max_places: number }

/** null = guests must not see it; see guestEvent(). `canPay`: the restaurant's bank details are complete. */
export function bookableEvent(row: BookableRow, canPay: boolean, now: Date): BookableEvent | null {
  const event = guestEvent(row, now)
  const { start } = eventPeriod(row)
  if (!event || !start) return null

  const deadline = new Date(start.getTime() - row.closes_hours * 3_600_000)
  const left = event.placesLeft
  const hasRoom = !row.signups_closed && (left === null || left >= row.min_places)
  const offer: Offer = now >= deadline ? 'closed' : row.price_mode !== 'free' && !canPay ? 'contact' : hasRoom ? 'book' : row.waiting_list ? 'wait' : 'full'

  return {
    ...event,
    offer,
    timeEnd: row.time_end?.slice(0, 5) ?? null,
    pictures: row.pictures,
    courses: row.price_mode === 'menu' ? row.courses : null,
    minPlaces: row.min_places,
    maxPlaces: offer === 'book' && left !== null ? Math.min(row.max_places, left) : row.max_places,
    arrivals: row.arrival_times.map((time) => time.slice(0, 5)),
    deadline: deadline.toISOString(),
    payUntil: row.price_mode === 'free' ? null : dateOf(holdUntil(row, now)),
  }
}

/** The row to save, or null when the request doesn't fit what is on offer now. The amount always comes from the event, `email` from the login. */
export function guestSignup(input: EventSignupInput, email: string, event: BookableEvent, row: BookableRow, now: Date) {
  if (input.intent !== event.offer || input.places < event.minPlaces || input.places > event.maxPlaces) return null
  const arrival_time = input.arrival_time ?? event.arrivals[0] ?? null
  if (arrival_time && !event.arrivals.includes(arrival_time)) return null

  const isFree = event.price_mode === 'free'
  const isHeld = input.intent === 'book' && !isFree
  return {
    name: `${input.first_name} ${input.last_name}`,
    email,
    phone: input.phone,
    note: input.note,
    places: input.places,
    arrival_time,
    payment_method: isFree ? 'none' as const : 'bank_transfer' as const,
    amount_cents: isFree ? 0 : input.places * (event.price_cents ?? 0),
    state: input.intent === 'wait' ? 'waiting' as const : isHeld ? 'held' as const : 'confirmed' as const,
    hold_expires_at: isHeld ? holdUntil(row, now).toISOString() : null,
    consent_at: now.toISOString(),
  }
}
