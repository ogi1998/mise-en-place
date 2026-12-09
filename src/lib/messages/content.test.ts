import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '@/lib/i18n/languages'
import { bookingConfirmed, bookingMoved, bookingOff, bookingPayment, bookingReceived, bookingUnpaid, greetingName, ownerBookingOff, ownerNewBooking, ownerVoucherOrdered, ownerVoucherPaid, ownerVoucherUnpaid, voucherOrdered, voucherReady, voucherUnpaid, type BookingMessageData, type VoucherMessageData } from './content'
import { renderEmail, type EmailContent } from './layout'

const BOOKING: BookingMessageData = {
  number: 'R-2026-0031', date: '2026-12-07', startTime: '2026-12-07T18:30:00+00:00', partySize: 2, area: 'Terasa', token: 'a'.repeat(64), bookAgainPath: '/r/test/table', package: null,
  firstName: 'Ana', lastName: 'TYPEDlast', email: 'ana@example.com', phone: '+386 40 111 222',
  notes: 'TYPEDnotes <b>x</b>', allergens: ['Gluten'], language: 'sl',
}

const PACKAGE: NonNullable<BookingMessageData['package']> = { name: 'Za pare', names: { en: 'For couples' }, count: 2, cents: 36000, isPaid: false, due: '2026-12-05T23:00:00+00:00' }

const VOUCHER: VoucherMessageData = {
  guests: null, nights: null, price_cents: 1250, price_parts: null, seller: null, receipt: null, lines: null, pay_until: '2026-12-22', access_token: 'b'.repeat(64),
  id: 'v', restaurant_id: 'r', type: 'value', amount: 12.5, courses: null, wines: null, wine_guests: null, hotel_addon: false,
  delivery_type: 'physical', delivery_address: { street: 'TYPEDstreet 1', city: 'Koper', postal_code: '6000', country: 'SI' },
  buyer_name: 'Žiga TYPEDlast', buyer_email: 'ziga@example.com', buyer_phone: null, recipient_name: 'TYPEDrecipient', dedication: 'TYPEDdedication',
  code: 'DM-2026-11', order_number: 'PR-2026-12', voucher_number: 'DM-2026-11', is_gift: false, is_practice: false, paid_on: '2026-12-06', paid_note: null, buyer_note: null, voided_at: null, void_reason: null, language: 'sl', status: 'paid', issued_at: null, expires_at: '2027-06-06T21:59:59Z',
  redeemed_at: null, redeemed_by_guest_id: null, created_at: '2026-12-06T10:00:00Z', updated_at: '2026-12-06T10:00:00Z',
}

const PAYEE = { name: 'A & B d.o.o.', street: 'Lepa cesta 15', postalCity: '3698 Loški Potok', iban: 'SI56051008010486080', bankName: null, purposeCode: 'OTHR' }

const render = (content: EmailContent) => {
  const { html, text } = renderEmail(content, 'Test', 'sl')
  return { html, text, all: [content.subject, html, text].join('\n') }
}

describe('greetingName', () => {
  it.each([
    ['Žiga Novak', 'Žiga'],
    ['Ana-Marija', 'Ana-Marija'],
    ['dr. Novak', null],
    ['evil.com', null],
    ['<b>Ana</b>', null],
    ['http://x.si now', null],
    ['', null],
    [null, null],
  ])('%s → %s', (name, expected) => expect(greetingName(name)).toBe(expected))
})

describe('guest messages', () => {
  it.each(LANGUAGES)('never repeat what a visitor typed (%s)', (language) => {
    const voucher = { ...VOUCHER, language }
    const messages = [
      bookingReceived({ ...BOOKING, language }, 'Test'),
      bookingConfirmed({ ...BOOKING, language }, 'Test'),
      bookingOff('booking_declined', { ...BOOKING, language }, 'Test'),
      bookingOff('booking_cancelled', { ...BOOKING, language }, 'Test'),
      bookingMoved({ ...BOOKING, language }, 'Test', { before: '2026-12-06T17:00:00Z', isRequest: true, message: null }),
      ...[PAYEE, null].map((payee) => bookingPayment({ ...BOOKING, package: PACKAGE, language }, payee, 'Test')),
      bookingUnpaid({ ...BOOKING, package: PACKAGE, language }, 'Test'),
      voucherOrdered(voucher, PAYEE, 'Test'),
      voucherOrdered(voucher, null, 'Test'),
      voucherUnpaid(voucher, 'Test'),
      ...(['digital', 'print', 'physical', 'pickup'] as const).map((delivery_type) => voucherReady({ ...voucher, delivery_type }, 'Test')),
    ]
    for (const message of messages) {
      expect(render(message).all).not.toContain('TYPED')
      expect(render(message).all).not.toMatch(/undefined|\bnull\b|NaN/)
    }
  })

  it.each([
    ['sl', 'ponedeljek, 7. december 2026', 'Termin še ni potrjen.'],
    ['en', '7 December 2026', 'not confirmed yet'],
    ['it', 'lunedì 7 dicembre 2026', 'non è ancora confermato'],
    ['de', 'Montag, 7. Dezember 2026', 'noch nicht bestätigt'],
  ] as const)('booking in %s: Ljubljana time, not confirmed', (language, date, notConfirmed) => {
    const { html, text } = render(bookingReceived({ ...BOOKING, language }, 'Test'))
    for (const body of [html, text]) {
      expect(body).toContain(date)
      expect(body).toContain('19:30')
      expect(body).toContain(notConfirmed)
    }
  })

  it('a package: what it is, what it costs and how to pay', () => {
    const booking = { ...BOOKING, package: PACKAGE, language: 'en' as const }
    expect(render(bookingReceived(booking, 'Test')).text).toMatch(/2 × For couples[\s\S]*€360\.00[\s\S]*we send you the payment details/)
    const { text } = render(bookingPayment(booking, PAYEE, 'Test'))
    for (const fact of ['€360.00', 'Paket R-2026-0031', 'IBAN', '2026']) expect(text).toContain(fact)
    expect(render(bookingConfirmed({ ...booking, package: { ...PACKAGE, isPaid: true } }, 'Test')).text).toContain('€360.00 (paid)')
    expect(render(bookingConfirmed({ ...BOOKING, language: 'en' }, 'Test')).text).not.toContain('Package')
    expect(render(ownerNewBooking(booking, true)).text).toContain('2 × Za pare')
    expect(render(ownerBookingOff('cancelled', { ...booking, package: { ...PACKAGE, isPaid: true } })).text).toContain('vračilo')
    expect(render(ownerBookingOff('cancelled', booking)).text).not.toContain('vračilo')
  })

  it.each(LANGUAGES)('confirmed, declined and cancelled have the facts (%s)', (language) => {
    for (const message of [bookingConfirmed({ ...BOOKING, language }, 'Test'), bookingOff('booking_declined', { ...BOOKING, language }, 'Test'), bookingOff('booking_cancelled', { ...BOOKING, language }, 'Test')]) {
      expect(message.greeting).toContain('Ana')
      for (const fact of ['19:30', 'R-2026-0031', '2026']) expect(render(message).text).toContain(fact)
    }
    expect(bookingConfirmed({ ...BOOKING, language }, 'Test').note).toContain('15')
  })
  it('a moved booking has the new and the old time, and confirms nothing', () => {
    const moved = (isRequest: boolean) => render(bookingMoved({ ...BOOKING, language: 'en' }, 'Test', { before: '2026-12-06T17:00:00Z', isRequest, message: 'See you <b>then</b>' }))
    expect(moved(false).text).toMatch(/7 December 2026[\s\S]*19:30[\s\S]*Before[\s\S]*6 December 2026, 18:00/)
    expect(moved(false).html).toContain('&lt;b&gt;then')
    expect(moved(false).text).not.toContain('not confirmed yet')
    expect(moved(true).text).toContain('not confirmed yet')
  })
  it('a message from staff is in the cancellation, escaped', () => {
    const { html, text } = render(bookingOff('booking_cancelled', { ...BOOKING, language: 'en' }, 'Test', 'Sorry, <b>water</b> damage'))
    expect(text).toContain('Sorry, <b>water</b> damage')
    expect(html).toContain('&lt;b&gt;water')
    expect(render(bookingOff('booking_cancelled', { ...BOOKING, language: 'en' }, 'Test')).text).not.toContain('Message from')
  })

  it('samples say so in the subject and first in the text', () => {
    for (const write of [(v: VoucherMessageData) => voucherOrdered(v, PAYEE, 'Test'), (v: VoucherMessageData) => voucherReady(v, 'Test'), (v: VoucherMessageData) => voucherUnpaid(v, 'Test'), (v: VoucherMessageData) => ownerVoucherUnpaid(v, true), (v: VoucherMessageData) => ownerVoucherOrdered(v, PAYEE, true), (v: VoucherMessageData) => ownerVoucherPaid(v, true)]) {
      const sample = write({ ...VOUCHER, is_practice: true })
      expect(sample.subject).toMatch(/^VZOREC: /)
      expect(sample.intro).toMatch(/^To je preizkusno sporočilo/)
      expect(write(VOUCHER).subject).not.toContain('VZOREC')
    }
  })

  it('voucher order has the bank details only when bank transfer is ready', () => {
    const ready = render(voucherOrdered(VOUCHER, PAYEE, 'Test'))
    expect(ready.html).toContain('A &amp; B d.o.o.')
    expect(ready.text).toContain('SI56 0510 0801 0486 080')
    expect(ready.text).toMatch(/12,50\s€/)

    const notReady = render(voucherOrdered(VOUCHER, null, 'Test'))
    expect(notReady.all).not.toContain('IBAN')
    expect(notReady.all).toContain('Navodila za plačilo')
  })
})

describe('owner notices', () => {
  it('have everything the guest wrote, escaped, in Slovenian', () => {
    const { html, text } = render(ownerNewBooking({ ...BOOKING, language: 'de' }, true))
    expect(text).toContain('Ana TYPEDlast')
    expect(text).toContain('TYPEDnotes')
    expect(text).toContain('ponedeljek, 7. december 2026')
    expect(text).toContain('Deutsch')
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;')
    expect(render(ownerVoucherPaid(VOUCHER, true)).text).toContain('TYPEDstreet 1, 6000 Koper')
  })

  it('warn when the guest got no email', () => {
    for (const notice of [(ok: boolean) => ownerNewBooking(BOOKING, ok), (ok: boolean) => ownerVoucherOrdered(VOUCHER, PAYEE, ok), (ok: boolean) => ownerVoucherPaid(VOUCHER, ok), (ok: boolean) => ownerVoucherUnpaid(VOUCHER, ok)]) {
      expect(render(notice(true)).all).not.toContain('Pozor')
      expect(render(notice(false)).all).toContain('Pozor')
    }
  })
})
