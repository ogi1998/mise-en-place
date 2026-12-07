import { EU_ALLERGENS } from '@/lib/allergens'
import { LANGUAGES, type Language } from '@/lib/i18n/languages'
import type { BookEntry, Contact, Guest, GuestTag } from './types'

const emailKey = (email: string | null) => email?.trim().toLowerCase() || null
const nameKey = (name: string) => name.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')

/** The last 8 digits: +386 41 123 456 and 041 123 456 are the same phone. phone_key() in the database does the same. */
export function phoneKey(phone: string | null): string | null {
  const digits = phone?.replace(/\D/g, '') ?? ''
  return digits.length >= 6 ? digits.slice(-8) : null
}

type Person = { entry: BookEntry | null; contacts: Contact[]; emails: Set<string>; phones: Set<string>; name: string }

/**
 * Joins the guest book and everyone who booked, ordered or signed up into people: by email, then phone, then exact name.
 * The name alone counts only when nothing speaks against it, so two people called Marija Novak with different emails
 * stay two people (agreed 7 Dec 2026; the spec joins them).
 */
export function joinPeople(book: BookEntry[], contacts: Contact[]): Guest[] {
  const people: Person[] = []
  const byEmail = new Map<string, Person>()
  const byPhone = new Map<string, Person[]>()
  const byName = new Map<string, Person[]>()
  const push = (map: Map<string, Person[]>, key: string, person: Person) => {
    const list = map.get(key)
    if (!list) map.set(key, [person])
    else if (!list.includes(person)) list.push(person)
  }

  function remember(person: Person, { name, email, phone }: { name: string; email: string | null; phone: string | null }) {
    const [e, p, n] = [emailKey(email), phoneKey(phone), nameKey(name)]
    if (e) { person.emails.add(e); if (!byEmail.has(e)) byEmail.set(e, person) }
    if (p) { person.phones.add(p); push(byPhone, p, person) }
    if (n) push(byName, n, person)
  }

  function find(contact: Contact): Person | undefined {
    const [e, p, n] = [emailKey(contact.email), phoneKey(contact.phone), nameKey(contact.name)]
    const sameEmail = e && byEmail.get(e)
    if (sameEmail) return sameEmail
    const samePhone = p ? byPhone.get(p) : undefined
    if (samePhone) return samePhone.find((person) => nameKey(person.name) === n) ?? samePhone[0]
    const sameName = (byName.get(n) ?? []).filter((person) => !(e && person.emails.size) && !(p && person.phones.size))
    // Two possible people: don't guess.
    return sameName.length === 1 ? sameName[0] : undefined
  }

  function add(entry: BookEntry | null, name: string): Person {
    const person: Person = { entry, contacts: [], emails: new Set(), phones: new Set(), name }
    people.push(person)
    return person
  }

  for (const entry of book) remember(add(entry, entry.name), entry)
  // Those with the most details first, so they connect the others whatever the order.
  const details = (contact: Contact) => (emailKey(contact.email) ? 2 : 0) + (phoneKey(contact.phone) ? 1 : 0)
  for (const contact of [...contacts].sort((a, b) => details(b) - details(a))) {
    const person = find(contact) ?? add(null, contact.name)
    person.contacts.push(contact)
    remember(person, contact)
  }
  return people.map(toGuest)
}

const first = <T>(values: (T | null | undefined | '')[]): T | null => values.find((value): value is T => !!value) ?? null
const toLanguage = (value: string | null) => LANGUAGES.find((language): language is Language => language === value) ?? null

function toGuest({ entry, contacts, name }: Person): Guest {
  const visits = contacts.reduce((sum, contact) => sum + contact.visits, 0)
  const isToday = contacts.some((contact) => contact.today)
  const ticked = [...new Set(contacts.flatMap((contact) => contact.allergens ?? []))].filter((allergen) => EU_ALLERGENS.includes(allergen))
  const allergies = entry?.allergies?.trim() || ticked.join(', ') || null
  const staffTags = entry?.tags ?? []

  const tags: GuestTag[] = [
    ...(isToday ? ['arriving' as const] : []),
    ...(visits >= 2 ? ['returning' as const] : []),
    ...staffTags,
    ...(allergies && !staffTags.includes('allergy') ? ['allergy' as const] : []),
  ]
  const times = (values: (string | null)[]) => values.filter((value) => value !== null).sort((a, b) => Date.parse(a) - Date.parse(b))

  return {
    id: entry?.id ?? contacts[0].id,
    ids: [...(entry ? [entry.id] : []), ...contacts.map((contact) => contact.id)],
    inBook: !!entry,
    sources: [...new Set(contacts.map((contact) => contact.source))],
    name: name.trim() || first(contacts.flatMap((contact) => [contact.email, contact.phone])) || 'No name',
    email: entry?.email ?? first(contacts.map((contact) => emailKey(contact.email))),
    phone: entry?.phone ?? first(contacts.map((contact) => contact.phone?.trim())),
    country: entry?.country ?? null,
    language: entry?.language ?? first(contacts.map((contact) => toLanguage(contact.language))),
    notes: entry?.notes ?? null,
    allergies,
    staffTags,
    tags,
    visits,
    lastVisit: times(contacts.map((contact) => contact.last_visit)).at(-1) ?? null,
    nextVisit: times(contacts.map((contact) => contact.next_visit))[0] ?? null,
    isToday,
    noShows: contacts.reduce((sum, contact) => sum + contact.no_shows, 0),
    loyaltyTier: first(contacts.map((contact) => contact.loyalty_tier)),
    spend: contacts.reduce((sum, contact) => sum + (contact.spend ?? 0), 0),
  }
}
