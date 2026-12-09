import type { BookingStatus } from '@/types/database'
import { dateOf, instantAtMinutes, today } from './dates'

/** The rules for table bookings (#62). The trigger guard_booking() in the database has the same ones for statuses; change both together. */

/** These count as guests of the day; no-shows, cancelled and declined bookings don't. */
export const HOLDS_PLACE: BookingStatus[] = ['requested', 'awaiting_payment', 'confirmed', 'seated']

export const holdsPlace = (status: string) => (HOLDS_PLACE as string[]).includes(status)

// ─── Statuses ────────────────────────────────────────────────────────────────

export const BOOKING_ACTIONS = ['confirm', 'decline', 'mark_paid', 'seat', 'no_show', 'cancel', 'undo'] as const
export type BookingAction = (typeof BOOKING_ACTIONS)[number]

const NEXT_STATUS: Record<Exclude<BookingAction, 'undo'>, BookingStatus> = {
  confirm: 'confirmed', decline: 'declined', mark_paid: 'confirmed', seat: 'seated', no_show: 'no_show', cancel: 'cancelled',
}

const ALLOWED: Partial<Record<BookingStatus, BookingAction[]>> = {
  requested: ['confirm', 'decline', 'seat', 'no_show', 'cancel'],
  awaiting_payment: ['mark_paid', 'seat', 'no_show', 'cancel'],
  confirmed: ['seat', 'no_show', 'cancel'],
  seated: ['cancel'],
}

export type BookingState = { status: BookingStatus; previous_status: BookingStatus | null; start_time: string }

/** What staff may do with a booking now. Seated, No-show and Cancelled can be undone until the end of the booking's day; Declined is final. */
export function bookingActions({ status, previous_status, start_time }: BookingState, now = new Date()): BookingAction[] {
  const undo: BookingAction[] = ['seated', 'no_show', 'cancelled'].includes(status) && previous_status && dateOf(start_time) >= today(now) ? ['undo'] : []
  return [...undo, ...(ALLOWED[status] ?? [])]
}

/** A package is paid in advance (#59), so a booking with one isn't confirmed before that. */
export const owesPackage = ({ package_cents, paid_at }: { package_cents: number | null; paid_at: string | null }) => package_cents !== null && !paid_at

/** The status after an action; null when there is nothing to go back to. */
export function statusAfter(action: BookingAction, booking: Pick<BookingState, 'previous_status'> & { package_cents: number | null; paid_at: string | null }): BookingStatus | null {
  if (action === 'confirm' && owesPackage(booking)) return 'awaiting_payment'
  return action === 'undo' ? booking.previous_status : NEXT_STATUS[action]
}

/** `cancellation_reason` when the guest used their private link. */
export const CANCELLED_BY_GUEST = 'Cancelled by the guest'
/** `cancellation_reason` when the package wasn't paid; expire_unpaid_bookings() in the database writes the same. */
export const NOT_PAID = 'Not paid in time'

// ─── Guest limit ─────────────────────────────────────────────────────────────

/** Error code of the routes and message of the database: the day has no room for this party. Staff may add it anyway. */
export const DAY_FULL = 'day_full'

/** Only a guard against typing errors (client, #81). The database has the same: the standard is 1–500, a day's own number 0–500. */
export const MAX_GUEST_LIMIT = 500

export const clampLimit = (value: number, min: 0 | 1) => Math.min(MAX_GUEST_LIMIT, Math.max(min, value))

/** A typed limit, moved into the allowed range; null when it isn't a whole number. */
export function readLimit(text: string, min: 0 | 1): number | null {
  return /^\d+$/.test(text.trim()) ? clampLimit(Number(text), min) : null
}

export const guestsOf = (bookings: { status: string; party_size: number }[]) =>
  bookings.reduce((sum, { status, party_size }) => sum + (holdsPlace(status) ? party_size : 0), 0)

/** How full a day is: green below 85 %, amber from 85 %, red at the limit and above. */
export function dayFill(guests: number, limit: number): { tone: 'ok' | 'wait' | 'risk'; over: number } {
  return { tone: guests >= limit ? 'risk' : guests >= limit * 0.85 ? 'wait' : 'ok', over: Math.max(0, guests - limit) }
}

/** Error code of the routes: someone else changed the booking after staff opened it (#77). */
export const BOOKING_CHANGED = 'changed'

/** Message of the database: not enough of this package left on the day. Staff can't go over it, but they can raise the limit. */
export const PACKAGE_FULL = 'package_full'

// ─── Length ──────────────────────────────────────────────────────────────────

/** Online requests always last this long; bookings by staff unless they choose something else. */
export const STANDARD_MINUTES = 120
export const MIN_MINUTES = 30
export const MAX_MINUTES = 8 * 60

export const LAST_MINUTE = 23 * 60 + 59
/** A later booking would be shorter than the shortest one. */
export const LATEST_START = LAST_MINUTE - MIN_MINUTES

/** Start and end of a booking. It is cut off at 23:59; null when it starts too late for that. */
export function bookingTimes(date: string, startMinutes: number, length: number): { start_time: string; end_time: string } | null {
  if (startMinutes > LATEST_START) return null
  return {
    start_time: instantAtMinutes(date, startMinutes).toISOString(),
    end_time: instantAtMinutes(date, Math.min(startMinutes + length, LAST_MINUTE)).toISOString(),
  }
}

// ─── Online booking ─────────────────────────────────────────────────────────

/** Larger parties call the restaurant. */
export const ONLINE_MAX_PARTY = 8
/** How many days ahead guests can book. */
export const ONLINE_DAYS = 60

// ─── Table and area ──────────────────────────────────────────────────────────

export const TABLE_NOTE_MAX = 24

const fold = (text: string) => text.trim().toLowerCase()

/** The table is only a note. When it is exactly the name of a table, screens with tables show the booking there. */
export function isAtTable(booking: { table_note: string | null }, table: { name: string }): boolean {
  return !!booking.table_note && fold(booking.table_note) === fold(table.name)
}

export const AREA_WISHES = ['inside', 'terrace'] as const
export type AreaWish = (typeof AREA_WISHES)[number]
export const AREA_WISH_LABELS: Record<AreaWish, string> = { inside: 'Inside', terrace: 'Terrace' }

/** The area on staff screens: the guests' wish. Bookings from before #65 without one show their room. */
export function bookingArea({ area_wish, service_areas }: { area_wish: string | null; service_areas: { name: string } | null }): string | null {
  const wish = AREA_WISHES.find((area) => area === area_wish)
  return wish ? AREA_WISH_LABELS[wish] : service_areas?.name ?? null
}
