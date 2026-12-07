import { EU_ALLERGENS } from '@/lib/allergens'
import { LANGUAGES, type Language } from '@/lib/i18n/languages'
import type { BookEntry, Contact, Guest, GuestTag } from './types'

const emailKey = (email: string | null | undefined) => email?.trim().toLowerCase() || null
const nameKey = (name: string) => name.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ')

/** The last 8 digits: +386 41 123 456 and 041 123 456 are the same phone. phone_key() in the database does the same. */
export function phoneKey(phone: string | null): string | null {
  const digits = phone?.replace(/\D/g, '') ?? ''
  return digits.length >= 6 ? digits.slice(-8) : null
}

type Identity = { name: string; email: string | null; phone: string | null }

/** An earlier email, phone or name of a guest in the book. */
function readAlias(alias: string): Identity {
  if (alias.includes('@')) return { name: '', email: alias, phone: null }
  return /^[-+\d ()/.]+$/.test(alias) ? { name: '', email: null, phone: alias } : { name: alias, email: null, phone: null }
}

export type Person = { entry: BookEntry | null; contacts: Contact[]; emails: Set<string>; phones: Set<string>; names: Set<string>; name: string }

/**
 * Joins the guest book and everyone who booked, ordered or signed up into people: by email, then phone, then exact name.
 * Stricter than the spec (agreed 7 Dec 2026), because erasing one person must not erase another:
 * - a shared phone doesn't join two people whose name and email both differ (couples);
 * - a name alone counts only when no email or phone differs, so two Marija Novaks stay two.
 */
export function joinPeople(book: BookEntry[], contacts: Contact[]): Person[] {
  const people: Person[] = []
  const byEmail = new Map<string, Person>()
  const byPhone = new Map<string, Person[]>()
  const byName = new Map<string, Person[]>()
  const push = (map: Map<string, Person[]>, key: string, person: Person) => {
    const list = map.get(key)
    if (!list) map.set(key, [person])
    else if (!list.includes(person)) list.push(person)
  }

  function remember(person: Person, { name, email, phone }: Identity) {
    const [e, p, n] = [emailKey(email), phoneKey(phone), nameKey(name)]
    if (e) { person.emails.add(e); if (!byEmail.has(e)) byEmail.set(e, person) }
    if (p) { person.phones.add(p); push(byPhone, p, person) }
    if (n) { person.names.add(n); push(byName, n, person) }
  }

  // Where several people are possible, don't guess.
  const only = (list: Person[]) => (list.length === 1 ? list[0] : undefined)

  function find(contact: Contact): Person | undefined {
    const [e, p, n] = [emailKey(contact.email), phoneKey(contact.phone), nameKey(contact.name)]
    const samePhone = (p && byPhone.get(p) || []).filter((person) => person.names.has(n) || !e || !person.emails.size)
    return (e && byEmail.get(e))
      || samePhone.find((person) => person.names.has(n))
      || only(samePhone)
      || only((byName.get(n) ?? []).filter((person) => !(e && person.emails.size) && !(p && person.phones.size)))
  }

  function add(entry: BookEntry | null, name: string): Person {
    const person: Person = { entry, contacts: [], emails: new Set(), phones: new Set(), names: new Set(), name }
    people.push(person)
    return person
  }

  const inBook = book.map((entry) => ({ entry, person: add(entry, entry.name) }))
  for (const { entry, person } of inBook) remember(person, entry)
  // After all current ones: an address someone uses now is theirs, not its earlier owner's.
  for (const { entry, person } of inBook) for (const alias of entry.aliases) remember(person, readAlias(alias))

  // Those with the most details first, so they connect the others whatever the order.
  const details = (contact: Contact) => (emailKey(contact.email) ? 2 : 0) + (phoneKey(contact.phone) ? 1 : 0)
  for (const contact of [...contacts].sort((a, b) => details(b) - details(a))) {
    const person = find(contact) ?? add(null, contact.name)
    person.contacts.push(contact)
    remember(person, contact)
  }
  return people
}

/**
 * What an entry must remember so that the person keeps their bookings, vouchers and signups once `current` is saved:
 * every email and phone they used, and the name where there is nothing else.
 */
export function aliasesFor({ entry, contacts }: Person, current: Identity): string[] {
  const used = contacts.flatMap(({ name, email, phone }) => (emailKey(email) || phoneKey(phone) ? [emailKey(email), phoneKey(phone) && phone] : [name]))
  const key = (value: string) => {
    const { name, email, phone } = readAlias(value)
    return emailKey(email) ?? phoneKey(phone) ?? nameKey(name)
  }
  const known = new Set([emailKey(current.email), phoneKey(current.phone), nameKey(current.name), ''])
  const aliases: string[] = []
  for (const value of [...used, ...(entry?.aliases ?? [])]) {
    const alias = value?.trim()
    if (!alias || known.has(key(alias))) continue
    known.add(key(alias))
    aliases.push(alias)
  }
  return aliases.slice(0, 100)
}

/** Ids of every booking contact, voucher and signup of a person. */
export const recordIds = ({ contacts }: Person, source: Contact['source']) =>
  contacts.filter((contact) => contact.source === source).flatMap((contact) => contact.records ?? [contact.id])

/** The person's records, as erase_guest() and guest_export() in the database take them. */
export const personRecords = (person: Person) => ({
  // The generated types don't know that it may be null: then there is no entry in the book.
  p_entry: (person.entry?.id ?? null) as string,
  p_guests: recordIds(person, 'booking'),
  p_vouchers: recordIds(person, 'voucher'),
  p_signups: recordIds(person, 'signup'),
})

type Contactable = Pick<Guest, 'name' | 'email' | 'phone'>

/** What staff type before a guest is erased: the email, else the phone, else the name. */
export function eraseConfirmation({ name, email, phone }: Contactable): { what: 'email' | 'phone number' | 'name'; value: string } {
  if (email) return { what: 'email', value: email }
  return phoneKey(phone) ? { what: 'phone number', value: phone! } : { what: 'name', value: name }
}

export function confirmsErase(guest: Contactable, typed: string): boolean {
  const { what, value } = eraseConfirmation(guest)
  return what === 'phone number' ? phoneKey(typed) === phoneKey(value) : nameKey(typed) === nameKey(value)
}

const first = <T>(values: (T | null | undefined | '')[]): T | null => values.find((value): value is T => !!value) ?? null
const toLanguage = (value: string | null) => LANGUAGES.find((language): language is Language => language === value) ?? null

export function toGuest(person: Person): Guest {
  const { entry, contacts, name } = person
  const visits = contacts.reduce((sum, contact) => sum + contact.visits, 0)
  const isToday = contacts.some((contact) => contact.today)
  const ticked = [...new Set(contacts.flatMap((contact) => contact.allergens ?? []))]
  const hasAllergies = !!entry?.allergies?.trim() || ticked.some((allergen) => EU_ALLERGENS.includes(allergen))
  const staffTags = entry?.tags ?? []

  const tags: GuestTag[] = [
    ...(isToday ? ['arriving' as const] : []),
    ...(visits >= 2 ? ['returning' as const] : []),
    ...staffTags,
    ...(hasAllergies && !staffTags.includes('allergy') ? ['allergy' as const] : []),
  ]
  const times = (values: (string | null)[]) => values.filter((value) => value !== null).sort((a, b) => Date.parse(a) - Date.parse(b))

  return {
    id: entry?.id ?? contacts[0].id,
    ids: [...(entry ? [entry.id] : []), ...contacts.flatMap((contact) => [contact.id, ...(contact.records ?? []).filter((id) => id !== contact.id)])],
    inBook: !!entry,
    sources: [...new Set(contacts.map((contact) => contact.source))],
    name: name.trim() || first(contacts.flatMap((contact) => [contact.email, contact.phone])) || 'No name',
    email: entry?.email ?? first(contacts.map((contact) => emailKey(contact.email))),
    phone: entry?.phone ?? first(contacts.map((contact) => contact.phone?.trim())),
    country: entry?.country ?? null,
    language: entry?.language ?? first(contacts.map((contact) => toLanguage(contact.language))),
    favourite_dish: entry?.favourite_dish ?? null,
    favourite_wine: entry?.favourite_wine ?? null,
    seating: entry?.seating ?? null,
    allergies: entry?.allergies ?? null,
    diet: entry?.diet ?? null,
    birthday: entry?.birthday ?? null,
    notes: entry?.notes ?? null,
    ticked,
    hasAllergies,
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
