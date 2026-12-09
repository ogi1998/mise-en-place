import { z } from 'zod'
import { LAST_MINUTE, LATEST_START, MAX_MINUTES, MIN_MINUTES, STANDARD_MINUTES, type AreaWish } from '@/lib/bookings'
import type { Language } from '@/lib/i18n/languages'
import { NEW_BOOKING_LIMITS, type bookingCreateSchema, type STAFF_SOURCES } from '@/schemas/manager/bookings'
import { clock, STEP, type Range } from './day'

/** A new booking while staff fill it in (#76). Times are minutes since midnight on the Ljubljana clock. */
export type Draft = {
  date: string
  start: number
  minutes: number
  name: string
  guests: number
  phone: string
  email: string
  language: Language
  area: AreaWish | null
  table: string
  notes: string
  allergies: string
  occasion: string
  source: (typeof STAFF_SOURCES)[number]
  /** Email the guest a confirmation: only with a valid email. */
  confirm: boolean
  /** The line of the timeline its bar is on; the line means nothing, it only keeps the bar where staff put it. */
  line: number
}

/** A guest staff picked, or came from the guest book with: it fills the draft. */
export type KnownGuest = { name: string; email: string | null; phone: string | null; language: string | null }

export const SOURCE_LABELS: Record<Draft['source'], string> = { phone: 'Phone', walk_in: 'Walk-in', email: 'Email', manual: 'Other' }

/** Lengths staff can choose: 30 minutes to 8 hours, in steps of 15. */
export const LENGTHS = Array.from({ length: (MAX_MINUTES - MIN_MINUTES) / STEP + 1 }, (_, index) => MIN_MINUTES + index * STEP)

export const isEmail = (value: string) => z.email().safeParse(value.trim()).success

const isLanguage = (value: string | null): value is Language => value === 'sl' || value === 'en' || value === 'it' || value === 'de'

export function newDraft(date: string, start: number, line = 0, guest?: KnownGuest | null): Draft {
  const draft: Draft = {
    date, start: Math.min(start, LATEST_START), minutes: STANDARD_MINUTES, name: '', guests: 2, phone: '', email: '', language: 'sl',
    area: null, table: '', notes: '', allergies: '', occasion: '', source: 'phone', confirm: false, line,
  }
  return guest ? withGuest(fitted(draft), guest) : fitted(draft)
}

/** Name, phone, email and language of a known guest; the confirmation goes out when there is an email. */
export function withGuest(draft: Draft, guest: KnownGuest): Draft {
  const email = guest.email ?? ''
  return { ...draft, name: guest.name, phone: guest.phone ?? '', email, language: isLanguage(guest.language) ? guest.language : draft.language, confirm: isEmail(email) }
}

/** Typing an email switches the confirmation on; without a valid one it is off. */
export const withEmail = (draft: Draft, email: string): Draft => ({ ...draft, email, confirm: isEmail(email) })

/** Whether closing it would lose something staff typed. The guests and times alone don't count. */
export const hasContent = (draft: Draft) => [draft.name, draft.phone, draft.email, draft.table, draft.notes, draft.allergies, draft.occasion].some((value) => value.trim() !== '')

/** Ends by 23:59 and starts by the latest start, never shorter than 30 minutes. */
function fitted(draft: Draft): Draft {
  const start = Math.max(0, Math.min(LATEST_START, draft.start))
  const minutes = Math.max(MIN_MINUTES, Math.min(MAX_MINUTES, draft.minutes, LAST_MINUTE - start))
  return { ...draft, start, minutes }
}

/** A new start keeps the length, as far as the day allows. */
export const startAt = (draft: Draft, start: number) => fitted({ ...draft, start })

/** A new end keeps the start. */
export const endAt = (draft: Draft, end: number) => fitted({ ...draft, minutes: end - draft.start })

export const lengthOf = (draft: Draft, minutes: number) => fitted({ ...draft, minutes })

export const endOf = (draft: Draft) => draft.start + draft.minutes

/** What part of the bar is dragged: the body moves it, the grips change one end and keep the other. */
export type DraftGrip = 'move' | 'start' | 'end'

const snap = (minutes: number) => Math.round(minutes / STEP) * STEP

/**
 * Where a dragged draft goes: in steps of 15 minutes, inside the hours shown, 30 minutes to 8 hours long, ending by 23:59.
 * `by`: how far it was dragged, in minutes.
 */
export function draggedDraft(draft: Draft, grip: DraftGrip, by: number, { from, to }: Range): Pick<Draft, 'start' | 'minutes'> {
  const last = Math.min(to, LAST_MINUTE), end = endOf(draft)
  if (grip === 'move') {
    const start = Math.max(from, Math.min(snap(draft.start + by), last - draft.minutes, LATEST_START))
    return { start, minutes: Math.min(draft.minutes, last - start) }
  }
  if (grip === 'start') {
    const start = Math.max(from, end - MAX_MINUTES, Math.min(snap(draft.start + by), end - MIN_MINUTES))
    return { start, minutes: end - start }
  }
  const newEnd = Math.min(last, draft.start + MAX_MINUTES, Math.max(snap(end + by), draft.start + MIN_MINUTES))
  return { start: draft.start, minutes: newEnd - draft.start }
}

/** Alt+← / →: 15 minutes earlier or later. With Shift: 15 minutes shorter or longer. */
export function nudged(draft: Draft, key: 'ArrowLeft' | 'ArrowRight', changesLength: boolean): Draft {
  const step = key === 'ArrowLeft' ? -STEP : STEP
  return changesLength ? lengthOf(draft, draft.minutes + step) : startAt(draft, Math.max(0, draft.start + step))
}

/** '19:30' → 1170; null when it isn't a time. */
export function minutesOf(time: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  return match ? Number(match[1]) * 60 + Number(match[2]) : null
}

/** "2 h 30 min" */
export const lengthLabel = (minutes: number) => [minutes >= 60 && `${Math.floor(minutes / 60)} h`, minutes % 60 && `${minutes % 60} min`].filter(Boolean).join(' ')

/** Why it can't be added yet, or null. */
export function draftProblem(draft: Draft): string | null {
  if (!draft.name.trim()) return 'Type the guest’s name.'
  if (!Number.isInteger(draft.guests) || draft.guests < 1 || draft.guests > NEW_BOOKING_LIMITS.guests) return `Guests: 1 to ${NEW_BOOKING_LIMITS.guests}.`
  if (draft.email.trim() && !isEmail(draft.email)) return 'This email address is not valid.'
  return null
}

/** What POST /api/manager/bookings gets. */
export function draftBody(draft: Draft): z.input<typeof bookingCreateSchema> {
  const text = (value: string) => value.trim() || null
  const email = text(draft.email)
  return {
    date: draft.date, start: clock(draft.start), minutes: draft.minutes, party_size: draft.guests,
    guest: { name: draft.name.trim(), email, phone: text(draft.phone) },
    language: draft.language, source: draft.source, area_wish: draft.area, table_note: text(draft.table),
    notes: text(draft.notes), allergy_note: text(draft.allergies), occasion: text(draft.occasion),
    send_confirmation: !!email && isEmail(email) && draft.confirm,
  }
}
