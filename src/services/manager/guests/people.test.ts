import { describe, expect, it } from 'vitest'
import { guestChangeSchema, newGuestSchema } from '@/schemas/manager/guests'
import { birthdayNote, filterGuests, initials, isInTab, sortGuests, type GuestFilter } from './list'
import { aliasesFor, confirmsErase, eraseConfirmation, joinPeople as join, personRecords, phoneKey, recordIds, toGuest } from './people'
import type { BookEntry, Contact, Guest } from './types'

const joinPeople = (book: BookEntry[], contacts: Contact[]) => join(book, contacts).map(toGuest)

let next = 0
const contact = (changes: Partial<Contact>): Contact => ({
  id: `c${next++}`, source: 'booking', records: null, name: 'Ana Novak', email: null, phone: null, language: 'sl', allergens: null,
  visits: 0, last_visit: null, next_visit: null, today: false, no_shows: 0, loyalty_tier: null, spend: null, ...changes,
})
const entry = (changes: Partial<BookEntry>): BookEntry => ({
  id: `b${next++}`, name: 'Ana Novak', email: null, phone: null, country: null, language: null, tags: [], notes: null, allergies: null,
  favourite_dish: null, favourite_wine: null, seating: null, diet: null, birthday: null, aliases: [], ...changes,
})
const count = (book: Partial<BookEntry>[], contacts: Partial<Contact>[]) => joinPeople(book.map(entry), contacts.map(contact)).length

describe('is the same person', () => {
  it('by email, whatever the name', () => expect(count([{ email: 'ana@x.si' }], [{ email: ' Ana@X.si ', name: 'A. Novak' }, { email: 'ana@x.si', source: 'voucher' }])).toBe(1))
  it('by phone in any notation', () => expect(count([{ phone: '041 123 456' }], [{ phone: '+386 41 123-456', name: 'Ana' }, { phone: '0038641123456', email: 'ana@x.si' }])).toBe(1))
  it('by exact name when nothing speaks against it', () => {
    expect(count([{}], [{ name: 'ana  NOVAK', email: 'ana@x.si' }])).toBe(1)
    expect(count([{ email: 'ana@x.si' }], [{ phone: '041 123 456' }])).toBe(1)
  })
  it('in any order: one with both details connects the others', () => {
    const contacts = [contact({ email: 'ana@x.si', name: 'A' }), contact({ phone: '041 123 456', name: 'B' }), contact({ email: 'ana@x.si', phone: '041123456', name: 'C' })]
    expect(joinPeople([], contacts)).toHaveLength(1)
    expect(joinPeople([], [...contacts].reverse())).toHaveLength(1)
  })
})

describe('are different people', () => {
  it('same name, different emails', () => expect(count([{ email: 'ana@x.si' }], [{ email: 'ana@y.si' }])).toBe(2))
  it('same name, different phones', () => expect(count([], [{ phone: '041 123 456' }, { phone: '041 999 999' }])).toBe(2))
  it('a couple sharing a phone', () => {
    const couple = [{ name: 'Ana Novak', email: 'ana@x.si', phone: '041 123 456' }, { name: 'Marko Novak', email: 'marko@x.si', phone: '+386 41 123 456' }]
    expect(count([], couple)).toBe(2)
    expect(count([couple[0]], [couple[1]])).toBe(2)
    // Whoever of the two called: the name decides, and without one nobody guesses.
    const people = joinPeople(couple.map(entry), [contact({ phone: '041123456', name: 'Marko Novak', visits: 1 }), contact({ phone: '041123456', name: 'M.' })])
    expect(people.map(({ name, visits }) => [name, visits])).toEqual([['Ana Novak', 0], ['Marko Novak', 1], ['M.', 0]])
  })
  it('only a name that fits two', () => expect(count([], [{ email: 'ana@x.si' }, { email: 'ana@y.si' }, { source: 'signup' }])).toBe(3))
  it('almost the same name', () => expect(count([{ name: 'Ana Novák' }], [{}])).toBe(2))
  it('two entries in the book, even with one phone', () => {
    const people = joinPeople([entry({ phone: '041 123 456', name: 'Jan' }), entry({ phone: '041 123 456' })], [contact({ phone: '041123456', visits: 1 })])
    expect(people.map(({ name, visits }) => [name, visits])).toEqual([['Jan', 0], ['Ana Novak', 1]])
  })
})

it('puts a person together', () => {
  const [ana, ...others] = joinPeople(
    [entry({ id: 'book', email: 'ana@x.si', country: 'Slovenia', tags: ['vip'], notes: 'Window' })],
    [
      contact({ id: 'one', email: 'ana@x.si', phone: '041 123 456', name: 'Anči', visits: 1, last_visit: '2026-11-02', next_visit: '2026-12-24T19:00:00+01:00', allergens: ['Vegan', 'Eggs'], language: 'fr' }),
      contact({ id: 'two', phone: '+38641123456', visits: 2, last_visit: '2026-11-20', next_visit: '2026-12-20T18:30:00+00:00', today: true, no_shows: 1, spend: 20, language: null }),
      contact({ id: 'three', source: 'signup', email: 'ana@x.si', language: 'de' }),
    ],
  )
  expect(others).toEqual([])
  expect(ana).toMatchObject({
    id: 'book', inBook: true, name: 'Ana Novak', phone: '041 123 456', country: 'Slovenia', language: 'de', notes: 'Window', allergies: null, ticked: ['Vegan', 'Eggs'], hasAllergies: true,
    tags: ['arriving', 'returning', 'vip', 'allergy'], staffTags: ['vip'], visits: 3, lastVisit: '2026-11-20', nextVisit: '2026-12-20T18:30:00+00:00', isToday: true, noShows: 1, spend: 20,
  })
  expect([...ana.ids].sort()).toEqual(['book', 'one', 'three', 'two'])
  expect([...ana.sources].sort()).toEqual(['booking', 'signup'])
})

describe('tags', () => {
  const tags = (book: Partial<BookEntry>, booked: Partial<Contact> = {}) => joinPeople([entry({ email: 'a@x.si', ...book })], [contact({ email: 'a@x.si', ...booked })])[0].tags
  it('Allergy comes by itself, once', () => {
    expect(tags({ allergies: 'Nuts' })).toEqual(['allergy'])
    expect(tags({ allergies: 'Nuts', tags: ['allergy'] })).toEqual(['allergy'])
    expect(tags({ allergies: '  ' }, { allergens: ['Vegan'] })).toEqual([])
  })
  it('Returning from the second visit on', () => {
    expect(tags({}, { visits: 1 })).toEqual([])
    expect(tags({}, { visits: 2 })).toEqual(['returning'])
  })
})

it('someone known only from a voucher is not in the book', () => {
  expect(joinPeople([], [contact({ id: 'v', source: 'voucher', name: ' ', email: 'a@x.si' })])[0]).toMatchObject({ id: 'v', inBook: false, name: 'a@x.si', tags: [] })
})

it('phone keys', () => {
  expect(['+386 41 123 456', '041/123-456', '12345', '123456', null].map(phoneKey)).toEqual(['41123456', '41123456', null, '123456', null])
})

describe('the list', () => {
  const guest = (name: string, changes: Partial<Guest> = {}): Guest => ({ ...joinPeople([entry({ name })], [])[0], ...changes })
  const names = (guests: Guest[]) => guests.map(({ name }) => name)
  const ALL: GuestFilter = { query: '', tag: '', country: '', hasNextVisit: false }

  it('is in Slovenian order', () => {
    const list = ['Žan', 'Zoran', 'Črt', 'Cene', 'Dane', 'Špela', 'Sara', 'ana'].map((name) => guest(name))
    expect(names(sortGuests(list, { by: 'name', descending: false }))).toEqual(['ana', 'Cene', 'Črt', 'Dane', 'Sara', 'Špela', 'Zoran', 'Žan'])
  })

  it('keeps guests without a next visit at the end', () => {
    const list = [guest('A'), guest('B', { nextVisit: '2026-12-20T18:00:00Z' }), guest('C', { nextVisit: '2026-12-10T18:00:00Z' })]
    expect(names(sortGuests(list, { by: 'next', descending: false }))).toEqual(['C', 'B', 'A'])
    expect(names(sortGuests(list, { by: 'next', descending: true }))).toEqual(['B', 'C', 'A'])
  })

  it('has every guest in Returning or First visit', () => {
    const tabs = (visits: number) => (['first', 'returning'] as const).filter((tab) => isInTab(guest('A', { visits }), tab))
    expect([0, 1, 2, 5].map(tabs)).toEqual([['first'], ['first'], ['returning'], ['returning']])
  })

  it.each([
    ['crnic', 1], ['ČRNIČ žiga', 1], ['ziga@', 1], ['041 123', 1], ['+386 41 123 456', 1], ['0038641123', 1], ['', 1], ['novak', 0], ['41 999', 0], ['+', 0],
  ])('search %j finds %i', (query, found) => {
    expect(filterGuests([guest('Žiga Črnič', { email: 'ziga@x.si', phone: '+386 41 123 456' })], 'all', { ...ALL, query })).toHaveLength(found)
  })

  it('filters', () => {
    const list = [guest('A', { tags: ['vip'], country: 'Italy' }), guest('B', { nextVisit: '2026-12-20T18:00:00Z' })]
    expect(names(filterGuests(list, 'all', { ...ALL, tag: 'vip' }))).toEqual(['A'])
    expect(names(filterGuests(list, 'all', { ...ALL, country: 'Italy' }))).toEqual(['A'])
    expect(names(filterGuests(list, 'all', { ...ALL, hasNextVisit: true }))).toEqual(['B'])
  })

  it('initials', () => expect(['Ana Marija Novak', 'žiga', ''].map(initials)).toEqual(['AM', 'Ž', '']))
})

describe('a corrected email, phone or name', () => {
  /** Saves a change the way the server does, and joins everyone again. */
  function after(book: BookEntry[], contacts: Contact[], change: Partial<BookEntry>) {
    const person = join(book, contacts)[0]
    const current = { ...(person.entry ?? { ...entry({}), ...toGuest(person) }), ...change } as BookEntry
    const changed = { ...current, aliases: aliasesFor(person, current) }
    return { aliases: changed.aliases, people: joinPeople([changed, ...book.slice(1)], contacts) }
  }

  it('keeps the bookings, and the bookings made later with the old one', () => {
    const contacts = [contact({ email: 'ana@x.si', visits: 2 }), contact({ email: 'ana@x.si', source: 'voucher' })]
    const { aliases, people } = after([entry({ email: 'ana@x.si' })], contacts, { email: 'ana@y.si', name: 'Ana Kovač' })
    expect(aliases).toEqual(['ana@x.si'])
    expect(people).toMatchObject([{ name: 'Ana Kovač', email: 'ana@y.si', visits: 2 }])
  })

  it('works for a phone and for someone with only a name', () => {
    expect(after([entry({ phone: '041 123 456' })], [contact({ phone: '+38641123456' })], { phone: '031 999 888', name: 'X' })).toMatchObject({ aliases: ['+38641123456'], people: [{ phone: '031 999 888' }] })
    expect(after([], [contact({ name: 'test', source: 'signup' })], { name: 'Tina Test' })).toMatchObject({ aliases: ['test'], people: [{ name: 'Tina Test', sources: ['signup'] }] })
  })

  it('forgets what nobody used, and what is current again', () => {
    expect(after([entry({ email: 'typo@x.si' })], [], { email: 'ana@x.si' }).aliases).toEqual([])
    expect(after([entry({ email: 'ana@y.si', aliases: ['ana@x.si'] })], [contact({ email: 'ana@x.si' })], { email: 'ana@x.si' }).aliases).toEqual([])
  })

  it('an address belongs to who uses it now', () => {
    const people = joinPeople([entry({ name: 'Old', email: 'b@x.si', aliases: ['a@x.si'] }), entry({ name: 'New', email: 'a@x.si' })], [contact({ email: 'a@x.si', name: 'Z', visits: 1 })])
    expect(people.map(({ name, visits }) => [name, visits])).toEqual([['Old', 0], ['New', 1]])
  })
})

it('knows every record of a person', () => {
  const [person] = join([], [contact({ id: 'g', email: 'a@x.si' }), contact({ id: 'v1', records: ['v1', 'v2'], source: 'voucher', email: 'a@x.si' })])
  expect([recordIds(person, 'booking'), recordIds(person, 'voucher'), recordIds(person, 'signup')]).toEqual([['g'], ['v1', 'v2'], []])
  expect([...toGuest(person).ids].sort()).toEqual(['g', 'v1', 'v2'])
})

it.each([
  ['1988-12-07', 'Today'], ['1988-12-08', 'Tomorrow'], ['1988-12-19', 'In 12 days'], ['1988-01-06', 'In 30 days'], ['1988-01-07', null], ['1988-12-06', null], [null, null],
])('birthday %s on 7 December: %s', (birthday, note) => expect(birthdayNote(birthday, '2026-12-07')).toBe(note))

it('birthday on 29 February and on New Year', () => {
  expect([birthdayNote('2000-02-29', '2026-02-28'), birthdayNote('2000-02-29', '2028-02-28'), birthdayNote('2000-01-01', '2026-12-31')]).toEqual(['Tomorrow', 'Tomorrow', 'Tomorrow'])
})

describe('a change in the profile', () => {
  it('says what is wrong with a birthday', () => {
    const message = (birthday: string) => guestChangeSchema.safeParse({ birthday }).error?.issues.map((issue) => issue.message)
    expect(message('0088-12-14')).toEqual(['Enter the full year of birth, e.g. 1988'])
    expect(message('2999-12-14')).toEqual(['This day is in the future. Choose the year the guest was born.'])
    expect(message('1988-12-14')).toBeUndefined()
  })
  it('has only what was changed; empty clears it', () => {
    expect(guestChangeSchema.parse({ notes: ' Hi ' })).toEqual({ notes: 'Hi' })
    expect(guestChangeSchema.parse({ birthday: '', language: '', phone: '' })).toEqual({ birthday: null, language: null, phone: null })
  })
  it.each([[{}], [{ name: ' ' }], [{ email: '' }], [{ email: 'x' }], [{ birthday: '2026-02-30' }], [{ birthday: '2999-01-01' }], [{ birthday: '0988-01-01' }], [{ language: 'fr' }], [{ aliases: ['a@x.si'] }], [{ restaurant_id: 'x' }]])(
    'refuses %j', (change) => expect(guestChangeSchema.safeParse(change).success).toBe(false))
})

describe('add guest', () => {
  const GUEST = { name: 'Ana', email: 'ana@x.si', phone: '', country: '', allergies: '', notes: '', tags: [] }
  const valid = (changes: object) => newGuestSchema.safeParse({ ...GUEST, ...changes }).success
  it('needs a name and an email', () => expect([valid({}), valid({ name: ' ' }), valid({ email: ' ' })]).toEqual([true, false, false]))
  it.each([[{ email: 'ana' }], [{ phone: 'abc' }], [{ tags: ['returning'] }], [{ restaurant_id: 'x' }], [{ visits: 5 }]])('refuses %j', (changes) => expect(valid(changes)).toBe(false))
})

describe('erasing a guest', () => {
  const ana = { name: 'Ana Novak', email: 'ana@x.si', phone: '041 123 456' }
  it('asks for the email, else the phone, else the name', () => {
    expect(eraseConfirmation(ana)).toEqual({ what: 'email', value: 'ana@x.si' })
    expect(eraseConfirmation({ ...ana, email: null })).toEqual({ what: 'phone number', value: '041 123 456' })
    expect(eraseConfirmation({ ...ana, email: null, phone: '12' })).toEqual({ what: 'name', value: 'Ana Novak' })
  })
  it('accepts only that', () => {
    expect(confirmsErase(ana, ' ANA@x.si ')).toBe(true)
    for (const typed of ['', 'ana@x.s', 'Ana Novak', '041 123 456']) expect(confirmsErase(ana, typed)).toBe(false)
    expect(confirmsErase({ ...ana, email: null }, '+386 41 123 456')).toBe(true)
    for (const typed of ['', '12', 'Ana Novak']) expect(confirmsErase({ ...ana, email: null }, typed)).toBe(false)
    expect(confirmsErase({ name: 'Ana Novak', email: null, phone: null }, '')).toBe(false)
  })
  it('takes every record of the person and nobody else’s', () => {
    const people = join([entry({ id: 'book', email: 'ana@x.si' })], [
      contact({ id: 'g1', email: 'ana@x.si' }), contact({ id: 'v1', source: 'voucher', records: ['v1', 'v2'], email: 'ana@x.si' }),
      contact({ id: 's1', source: 'signup', records: ['s1'], email: 'ana@x.si' }), contact({ id: 'g2', email: 'ana@y.si' }),
    ])
    expect(people.map(personRecords)).toEqual([
      { p_entry: 'book', p_guests: ['g1'], p_vouchers: ['v1', 'v2'], p_signups: ['s1'] }, { p_entry: null, p_guests: ['g2'], p_vouchers: [], p_signups: [] },
    ])
  })
})
