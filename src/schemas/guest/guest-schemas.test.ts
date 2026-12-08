import { describe, expect, it } from 'vitest'
import { bookingNotes, bookingRequestSchema, fullPhone } from './booking'
import { isName, nameField, phoneField } from './fields'
import { voucherOrderSchema } from './voucher-order'

const ID = '7a08222d-cbcf-4a30-9ba9-6f8bf4004226'
const fails = (schema: { safeParse: (v: unknown) => { success: boolean } }, value: unknown) => !schema.safeParse(value).success

describe('name rule', () => {
  it.each(['Ana', 'Žiga Črnič', "O'Brien", 'O’Brien', 'Jean-Luc', 'J. R. Novak', 'J.Novak', 'dr. Müller', 'Владимир', '李明', 'José María', 'Nguyễn Văn'])('accepts %s', (name) => {
    expect(isName(name)).toBe(true)
  })

  it.each(['A', 'x'.repeat(61), 'Ana1', 'ana@mail.si', 'http://evil', 'a/b', 'Ana: hi', 'evil.com', 'www.evil.com', 'Win at evil.com now', 't.me', 'T.ME', '<b>Ana</b>', '€€€', '--', '.', 'Ana\nBcc'])('refuses %j', (name) => {
    expect(isName(name)).toBe(false)
  })

  it('adds a forgotten space instead of refusing the name', () => {
    expect(nameField.parse('dr.Novak')).toBe('dr. Novak')
    expect(nameField.parse('J.R.Novak')).toBe('J.R. Novak')
    expect(nameField.parse('mag.Žiga Črnič')).toBe('mag. Žiga Črnič')
    expect(nameField.parse('Evil.Com')).toBe('Evil. Com') // no longer a link
    for (const link of ['evil.com', 'Evil.com', 'www.Evil.com', 'T.ME']) expect(fails(nameField, link)).toBe(true)
  })

  it('tidies spaces and tells empty from wrong', () => {
    expect(nameField.parse('  Ana   Marija ')).toBe('Ana Marija')
    expect(nameField.safeParse(' ').error?.issues.map((i) => i.message)).toEqual(['error_required'])
    expect(nameField.safeParse('Ana1').error?.issues.map((i) => i.message)).toEqual(['error_name'])
  })
})

describe('phone', () => {
  it('accepts usual ways to write it and refuses the rest', () => {
    for (const phone of ['+386 41 123 456', '041/123-456', '(01) 234 56 78']) expect(fails(phoneField, phone)).toBe(false)
    for (const phone of ['12345', 'call me', '+386 41 evil', '------', '1'.repeat(30)]) expect(fails(phoneField, phone)).toBe(true)
  })
})

const ORDER = { restaurant_id: ID, type: 'value', amount: 12.5, delivery_type: 'digital', buyer_name: 'Ana Novak', buyer_email: ' Ana@Example.com ' }

describe('voucher order', () => {
  it('accepts a normal order and cleans it', () => {
    expect(voucherOrderSchema.parse({ ...ORDER, buyer_phone: '', recipient_name: ' ', dedication: '' })).toMatchObject({
      buyer_email: 'ana@example.com', buyer_phone: null, recipient_name: null, dedication: null, amount: 12.5, hotel_addon: false,
    })
  })

  it('keeps only what belongs to the type', () => {
    const order = voucherOrderSchema.parse({ ...ORDER, type: 'experience_menu', amount: 500, courses: 7, wine_guests: 3, delivery_address: { street: 'A', city: 'B' } })
    expect(order).toMatchObject({ amount: null, courses: 7, wine_guests: null, delivery_address: null })
  })

  it.each([
    ['no amount', { amount: null }],
    ['a negative amount', { amount: -5 }],
    ['half a cent', { amount: 10.005 }],
    ['a huge amount', { amount: 1e9 }],
    ['an amount as text', { amount: '50' }],
    ['a menu without courses', { type: 'experience_menu' }],
    ['a menu we do not have', { type: 'experience_menu', courses: 6 }],
    ['an unknown type', { type: 'free_dinner' }],
    ['post without an address', { delivery_type: 'physical' }],
    ['a link as the name', { buyer_name: 'evil.com' }],
    ['a link as the recipient', { recipient_name: 'evil.com' }],
    ['a wrong email', { buyer_email: 'ana@' }],
    ['a very long message', { dedication: 'x'.repeat(501) }],
    ['fields that do not belong there', { status: 'active' }],
  ])('refuses %s', (_, change) => {
    expect(fails(voucherOrderSchema, { ...ORDER, ...change })).toBe(true)
  })
})

const BOOKING = { restaurant_id: ID, party_size: 2, booking_date: '2026-12-08', slot_time: '19:30', first_name: 'Ana', last_name: 'Novak', phone: '+386 41 123 456', consent: true }

describe('booking request', () => {
  it('accepts a normal request, also without a phone', () => {
    expect(bookingRequestSchema.parse({ ...BOOKING, phone: '', allergens: ['Gluten', 'Gluten'], notes: ' ' })).toMatchObject({ phone: null, allergens: ['Gluten'], notes: null, area_wish: null, newsletter: false })
  })
  it('writes one note for staff', () => {
    expect(bookingNotes(' 1 guest ', 'window')).toBe('Allergies: 1 guest\nwindow')
    expect(bookingNotes('', ' window ')).toBe('window')
    expect(bookingNotes('', '')).toBeNull()
    expect(fails(bookingRequestSchema, { ...BOOKING, notes: bookingNotes('x'.repeat(150), 'y'.repeat(150)) })).toBe(false)
  })
  it.each([
    ['041 123 456', '+386 41 123 456'], ['41 123 456', '+386 41 123 456'], ['(0)41 123456', '+386 41 123456'],
    ['+39 333 123', '+39 333 123'], ['0039 333 123', '+39 333 123'], ['  ', ''],
  ])('phone %j becomes %j', (typed, phone) => expect(fullPhone('+386', typed)).toBe(phone))

  it.each([
    ['no guests', { party_size: 0 }],
    ['more than 8 guests', { party_size: 9 }],
    ['no consent', { consent: false }],
    ['an allergen we do not have', { allergens: ['<script>'] }],
    ['half a guest', { party_size: 1.5 }],
    ['a date that does not exist', { booking_date: '2026-02-30' }],
    ['a time that does not exist', { slot_time: '25:00' }],
    ['a link as the name', { first_name: 'evil.com' }],
    ['an email in the body', { email: 'someone@else.si' }],
    ['very long notes', { notes: 'x'.repeat(400) }],
  ])('refuses %s', (_, change) => {
    expect(fails(bookingRequestSchema, { ...BOOKING, ...change })).toBe(true)
  })
})
