import type { Guest, GuestTag } from './types'

export type GuestTab = 'all' | 'today' | 'returning' | 'first'
export type GuestSort = { by: 'name' | 'country' | 'visits' | 'next'; descending: boolean }
export type GuestFilter = { query: string; tag: GuestTag | ''; country: string; hasNextVisit: boolean }

export function isInTab(guest: Guest, tab: GuestTab): boolean {
  if (tab === 'today') return guest.isToday
  if (tab === 'returning') return guest.visits >= 2
  return tab === 'all' || guest.visits <= 1
}

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/ß/g, 'ss')
const national = (phone: string) => phone.replace(/\D/g, '').replace(/^(00)?386|^00|^0/, '')

/** Every word must be found, accents don't matter; or the whole query is part of a phone number in any notation. */
function matchesQuery(guest: Guest, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const text = fold(`${guest.name} ${guest.email ?? ''}`)
  if (words.every((word) => text.includes(word))) return true
  const digits = national(query)
  return /^[+\d ()/.-]+$/.test(query.trim()) && digits.length >= 3 && national(guest.phone ?? '').includes(digits)
}

export function filterGuests(guests: Guest[], tab: GuestTab, { query, tag, country, hasNextVisit }: GuestFilter): Guest[] {
  return guests.filter((guest) =>
    isInTab(guest, tab)
    && (!tag || guest.tags.includes(tag))
    && (!country || guest.country === country)
    && (!hasNextVisit || !!guest.nextVisit)
    && matchesQuery(guest, query))
}

// Slovenian order: c, č, d … s, š … z, ž.
const collator = new Intl.Collator('sl')

/** Guests without a country or next visit come last either way; equal ones are by name. */
export function sortGuests(guests: Guest[], { by, descending }: GuestSort): Guest[] {
  const direction = descending ? -1 : 1
  const byName = (a: Guest, b: Guest) => collator.compare(a.name, b.name) || a.id.localeCompare(b.id)
  const emptyLast = (a: string | null, b: string | null, compare: (a: string, b: string) => number) =>
    a && b ? compare(a, b) * direction : Number(!a) - Number(!b)

  return [...guests].sort((a, b) => ({
    name: () => byName(a, b) * direction,
    country: () => emptyLast(a.country, b.country, collator.compare),
    visits: () => (a.visits - b.visits) * direction,
    next: () => emptyLast(a.nextVisit, b.nextVisit, (x, y) => Date.parse(x) - Date.parse(y)),
  })[by]() || byName(a, b))
}

/** 'Ana Marija Novak' → 'AM' */
export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase()
