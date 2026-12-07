import type { Language } from '@/lib/i18n/languages'
import { eventPeriod, eventStatus } from '@/services/manager/events/status'
import type { Event, EventKind } from '@/services/manager/events/types'

type EventTexts = Partial<Record<Language, { name?: string; label?: string; text?: string }>>

/** What a guest may know about an event. Built on the server; never contains signups or staff notes. */
export type GuestEvent = {
  id: string
  kind: Exclude<EventKind, 'package'>
  /** Slovenian, the fallback. */
  name: string
  texts: EventTexts
  date: string
  /** 'HH:MM' */
  time: string
  price_mode: Event['price_mode']
  price_cents: number | null
  /** full: no places, or closed by staff. closed: the deadline has passed. */
  state: 'open' | 'full' | 'closed'
  /** null = no limit */
  placesLeft: number | null
}

export type GuestEventRow = Pick<
  Event,
  'id' | 'kind' | 'status' | 'name' | 'date' | 'time_start' | 'time_end' | 'valid_until' | 'capacity' | 'signups_closed' | 'closes_hours' | 'is_public' | 'price_mode' | 'price_cents'
> & { texts: unknown; taken: number }

/** null for everything guests must not see: drafts, cancelled, private, packages (#59), and what has already started. */
export function guestEvent(row: GuestEventRow, now: Date): GuestEvent | null {
  const { start } = eventPeriod(row)
  const state = eventStatus(row, now)
  if (row.status !== 'published' || !row.is_public || row.kind === 'package' || !row.date || !row.time_start || !start || start <= now) return null
  if (state !== 'open' && state !== 'full' && state !== 'closed') return null
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    texts: guestTexts(row.texts),
    date: row.date,
    time: row.time_start.slice(0, 5),
    price_mode: row.price_mode,
    price_cents: row.price_cents,
    state,
    placesLeft: row.capacity === null ? null : Math.max(0, row.capacity - row.taken),
  }
}

/** Only the fields guests see, whatever else is saved there. */
export function guestTexts(saved: unknown): EventTexts {
  return Object.fromEntries(
    Object.entries((saved ?? {}) as EventTexts).map(([language, texts]) => [language, { name: texts?.name, label: texts?.label, text: texts?.text }]),
  )
}

/** Name, small line and text in the guest's language; each falls back to Slovenian on its own. */
export function eventWords(event: Pick<GuestEvent, 'name' | 'texts'>, language: Language) {
  const own = event.texts[language]
  const slovenian = event.texts.sl
  return {
    name: own?.name || event.name,
    label: own?.label || slovenian?.label || null,
    text: own?.text || slovenian?.text || null,
  }
}

/** At most `max` characters on one line, cut after a whole word. */
export function shorten(text: string, max: number): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line.length <= max) return line
  const cut = line.slice(0, max - 1)
  const end = line[max - 1] === ' ' ? cut.length : cut.lastIndexOf(' ')
  return `${cut.slice(0, end > 0 ? end : cut.length).replace(/[\s.,;:–-]+$/, '')}…`
}
