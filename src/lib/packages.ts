import { addDays, dateOf, dayEnd, dayOfWeek, formatTime } from './dates'
import type { Language } from './i18n/languages'
import { si00Reference } from './payments/upn-qr'

/** Packages (#59): an offer guests add to a table booking, e.g. dinner and a night for two. The price is for the whole package. */

type Words = { name?: string; label?: string; text?: string; included?: string }

/** What a guest may know about a package on one date. */
export type GuestPackage = {
  id: string
  /** Slovenian, the fallback. */
  name: string
  texts: Partial<Record<Language, Words>>
  /** The cover, a public link. */
  picture: string | null
  priceCents: number
  /** How many people one package is for. */
  people: number
  /** How many are left on this date. */
  left: number
  /** 'HH:MM': bookings from this time on can have it, because it must be ordered some hours before. */
  from: string
}

export type PackageRow = {
  id: string
  name: string
  texts: unknown
  pictures: string[]
  kind: string
  status: string
  price_cents: number | null
  people_per_package: number
  weekdays: number[]
  valid_from: string | null
  valid_until: string | null
  daily_limit: number | null
  closes_hours: number
}

/** null = not on offer on this date. `taken`: packages of the bookings that hold a place that day. */
export function guestPackage(row: PackageRow, taken: number, date: string, now: Date): GuestPackage | null {
  if (row.kind !== 'package' || row.status !== 'published' || !row.price_cents || !row.daily_limit) return null
  if (!row.valid_from || !row.valid_until || date < row.valid_from || date > row.valid_until || !row.weekdays.includes(dayOfWeek(date))) return null
  const earliest = new Date(now.getTime() + row.closes_hours * 3_600_000)
  if (dateOf(earliest) > date) return null
  return {
    id: row.id,
    name: row.name,
    texts: packageTexts(row.texts),
    picture: row.pictures[0] ?? null,
    priceCents: row.price_cents,
    people: row.people_per_package,
    left: Math.max(0, row.daily_limit - taken),
    from: dateOf(earliest) < date ? '00:00' : formatTime(earliest),
  }
}

/** Only the fields guests see, whatever else is saved there. */
export function packageTexts(saved: unknown): GuestPackage['texts'] {
  return Object.fromEntries(
    Object.entries((saved ?? {}) as GuestPackage['texts']).map(([language, words]) => [language, { name: words?.name, label: words?.label, text: words?.text, included: words?.included }]),
  )
}

/** In the guest's language; each text falls back to Slovenian on its own. */
export function packageWords({ name, texts }: Pick<GuestPackage, 'name' | 'texts'>, language: Language) {
  const pick = (key: keyof Words) => texts[language]?.[key] || texts.sl?.[key] || null
  return { name: texts[language]?.name || name, label: pick('label'), text: pick('text'), included: pick('included') }
}

/** How many a party can take: a couples package for 5 people twice, the fifth just eats. */
export const mostPackages = ({ people, left }: Pick<GuestPackage, 'people' | 'left'>, party: number) => Math.min(left, Math.floor(party / people))

/** Too big for the party: not shown at all. Sold out ones are shown, but can't be chosen. */
export const packagesFor = (packages: GuestPackage[], party: number, time: string | null) =>
  packages.filter(({ people, from }) => people <= party && (!time || time >= from))

/** Until the end of the last day to pay, counted from when staff accept, but never past the start of the booking. */
export function paymentDue(startTime: string, paymentDays: number, now: Date): Date {
  const [start, lastDay] = [new Date(startTime), dayEnd(addDays(dateOf(now), paymentDays))]
  return start < lastDay ? start : lastDay
}

/** The bank transfer for the packages of a booking. */
export function packagePayment({ number, cents, due }: { number: string; cents: number; due: string | null }) {
  return { amountCents: cents, purpose: `Paket ${number}`, reference: si00Reference(number), dueDate: due && dateOf(due) }
}
