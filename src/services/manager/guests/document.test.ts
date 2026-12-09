import { describe, expect, it } from 'vitest'
import { forgottenColumns, guestDocument, type GuestExport } from './document'

const EMPTY: GuestExport = { contact_details: [], bookings: [], vouchers: [], voucher_drafts: [], event_signups: [], messages_sent: [] }
const text = (data: Partial<GuestExport>, language: 'sl' | 'en' = 'en') =>
  guestDocument({ ...EMPTY, ...data }, language).flatMap(({ records }) => records).map(({ heading, lines }) => [heading, ...lines.map(({ label, value }) => `${label}: ${value}`)].map((line) => line?.replace(/\s/g, ' ')))

describe('the document for a guest', () => {
  it('writes dates, times and words the way people do', () => {
    const booking = { booking_date: '2026-12-06', start_time: '2026-12-06T17:00:00+00:00', end_time: '2026-12-06T19:00:00+00:00', party_size: 2, status: 'no_show', allergens: ['Gluten', 'Vegan', 'kiwi'], spend_amount: 80, is_delayed: false }
    expect(text({ bookings: [booking] })).toEqual([['6 December 2026, 18:00–20:00', 'Guests: 2', 'Status: Did not arrive', 'Allergies: Gluten, Vegan, kiwi', 'Spend: €80.00']])
    expect(text({ bookings: [booking] }, 'sl')[0]).toContain('Stanje: Gost ni prišel')
  })
  it('names the voucher and the event', () => {
    expect(text({ vouchers: [{ code: 'V1', type: 'value', amount: 55, hotel_addon: false, status: 'paid', delivery_address: { street: 'Trg 1', postal_code: '1000', city: 'Ljubljana' } }] })[0]).toEqual(
      ['V1', expect.stringContaining('€55.00'), 'Status: Paid', 'Address: Trg 1, 1000 Ljubljana'])
    expect(text({ event_signups: [{ event: 'Wine evening', event_date: '2026-12-05', state: 'confirmed', amount_cents: 9000 }] })).toEqual([['Wine evening', 'Date: 5 December 2026', 'Status: Confirmed', 'Amount: €90.00']])
  })
  it('includes what staff wrote, and leaves out what is empty', () => {
    expect(text({ guest_book: { name: 'Ana', notes: 'Likes Teran', tags: [], aliases: ['ana@old.si'] } })).toEqual([[undefined, 'Name: Ana', 'Staff notes: Likes Teran', 'Earlier details: ana@old.si']])
  })
  it('shows a word it does not know instead of hiding it', () => {
    expect(text({ messages_sent: [{ type: 'booking_swapped', status: 'sent' }] })[0][0]).toBe('booking_swapped')
  })
  it('notices a column nobody thought of', () => {
    expect(forgottenColumns({ ...EMPTY, bookings: [{ party_size: 2, shoe_size: 42 }] })).toEqual(['bookings.shoe_size'])
  })
})
