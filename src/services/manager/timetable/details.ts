import type { z } from 'zod'
import { dateOf, minutesOfDay } from '@/lib/dates'
import { NEW_BOOKING_LIMITS, type bookingChangeSchema } from '@/schemas/manager/bookings'
import { clock } from './day'
import { isEmail } from './draft'

/** The rules of the booking details panel (#77). */

export type TypedGuest = { name: string; email: string; phone: string }
type Guest = { first_name: string; last_name: string; email: string | null; phone: string | null } | null

/** Name and contact as the form starts. */
export const typedGuestOf = (guests: Guest): TypedGuest => ({
  name: guests ? `${guests.first_name} ${guests.last_name}`.trim() : '',
  email: guests?.email ?? '',
  phone: guests?.phone ?? '',
})

const isSameText = (a: string, b: string) => a.trim().replace(/\s+/g, ' ') === b.trim().replace(/\s+/g, ' ')

/** Whether staff changed anything in name and contact. */
export function guestChanged(guests: Guest, typed: TypedGuest): boolean {
  const saved = typedGuestOf(guests)
  return !isSameText(saved.name, typed.name) || saved.email.toLowerCase() !== typed.email.trim().toLowerCase() || !isSameText(saved.phone, typed.phone)
}

/** What is wrong with the typed guest, in words for staff; null when it can be saved. */
export function guestProblem(typed: TypedGuest): string | null {
  if (!typed.name.trim()) return 'Add the guest’s name.'
  if (typed.name.trim().length > NEW_BOOKING_LIMITS.name) return `The name can have at most ${NEW_BOOKING_LIMITS.name} characters.`
  if (typed.email.trim() && !isEmail(typed.email)) return 'This email address is not valid.'
  return null
}

export function guestBody(typed: TypedGuest): NonNullable<z.input<typeof bookingChangeSchema>['guest']> {
  return { name: typed.name.trim().replace(/\s+/g, ' '), email: typed.email.trim().toLowerCase() || null, phone: typed.phone.trim() || null }
}

/** Minutes the booking lasts. */
export const lengthOfBooking = ({ start_time, end_time }: { start_time: string; end_time: string }) => Math.round((Date.parse(end_time) - Date.parse(start_time)) / 60_000)

/** The start of a move, rounded to 5 minutes; null when it isn't a time. */
export function moveStart(time: string): string | null {
  const match = /^(\d{2}):(\d{2})/.exec(time)
  if (!match) return null
  return clock(Math.min(23 * 60 + 55, Math.round((Number(match[1]) * 60 + Number(match[2])) / 5) * 5))
}

/** Where the booking is now: its date and 'HH:MM'. */
export const placeOf = ({ start_time }: { start_time: string }) => ({ date: dateOf(start_time), start: clock(minutesOfDay(start_time)) })

/** Table suggestions: the room codes in their order, then other notes used before in a natural order (T2 before T10); each once. */
export function tableSuggestions(codes: string[], notes: (string | null)[]): string[] {
  const seen = new Set<string>()
  const once = (names: (string | null)[]) => names.flatMap((name) => {
    const clean = name?.trim()
    if (!clean || seen.has(clean.toLowerCase())) return []
    seen.add(clean.toLowerCase())
    return [clean]
  })
  const fromCodes = once(codes)
  return [...fromCodes, ...once(notes).sort((a, b) => a.localeCompare(b, 'sl', { numeric: true, sensitivity: 'base' }))]
}
