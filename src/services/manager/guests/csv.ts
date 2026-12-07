import { EU_ALLERGENS } from '@/lib/allergens'
import { dateOf, formatTime } from '@/lib/dates'
import { LANGUAGE_NAMES } from '@/lib/i18n/languages'
import type { Guest, GuestTag } from './types'

type Cell = string | number | null

const COLUMNS: [title: string, value: (guest: Guest, tagLabel: (tag: GuestTag) => string) => Cell][] = [
  ['Name', (guest) => guest.name],
  ['Email', (guest) => guest.email],
  ['Phone', (guest) => guest.phone],
  ['Country', (guest) => guest.country],
  ['Language', (guest) => guest.language && LANGUAGE_NAMES[guest.language]],
  ['Birthday', (guest) => guest.birthday],
  ['Tags', (guest, tagLabel) => guest.tags.map(tagLabel).join(', ')],
  ['Visits', (guest) => guest.visits],
  ['Last visit', (guest) => guest.lastVisit],
  ['Next visit', (guest) => guest.nextVisit && `${dateOf(guest.nextVisit)} ${formatTime(guest.nextVisit)}`],
  ['No-shows', (guest) => guest.noShows],
  ['Favourite dish', (guest) => guest.favourite_dish],
  ['Favourite wine', (guest) => guest.favourite_wine],
  ['Seating', (guest) => guest.seating],
  ['Allergies', (guest) => guest.allergies],
  ['Diet', (guest) => guest.diet],
  ['Allergies ticked when booking', (guest) => guest.ticked.filter((item) => EU_ALLERGENS.includes(item)).join(', ')],
  ['Diet ticked when booking', (guest) => guest.ticked.filter((item) => !EU_ALLERGENS.includes(item)).join(', ')],
  ['Notes for the team', (guest) => guest.notes],
]

/**
 * Guests type some of this themselves, and a spreadsheet runs a text that starts with = + - or @ as a formula.
 * A tab in front makes it plain text. It also keeps the + or 0 a phone number starts with.
 */
function cell(value: Cell): string {
  if (typeof value === 'number') return String(value)
  const text = value ?? ''
  const isRisky = /^\s*[=+\-@]/.test(text) || /^0\d/.test(text)
  return `"${(isRisky ? `\t${text}` : text).replace(/"/g, '""')}"`
}

/** One row per guest, for Excel: semicolons as Slovenian Excel expects, and a mark at the start so that č, š, ž are right. */
export function guestsCsv(guests: Guest[], tagLabel: (tag: GuestTag) => string): string {
  const rows = guests.map((guest) => COLUMNS.map(([, value]) => cell(value(guest, tagLabel))))
  return '﻿' + [COLUMNS.map(([title]) => cell(title)), ...rows].map((row) => row.join(';')).join('\r\n')
}
