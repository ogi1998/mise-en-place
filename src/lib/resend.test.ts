import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LANGUAGES } from './i18n/languages'
import { sendBookingReceived, sendVoucherActivation, sendVoucherOrderConfirmation } from './resend'

const send = vi.hoisted(() => vi.fn())
vi.mock('resend', () => ({ Resend: class { emails = { send } } }))

const sent = () => send.mock.calls[0][0] as { subject: string; html: string; text?: string }
beforeEach(() => send.mockReset())

const ORDER = {
  to: 'guest@example.com',
  buyerName: 'Žiga',
  restaurantName: 'Test',
  code: '#014-2026',
  language: 'sl',
  item: 'Vrednostni bon',
  delivery: 'Po e-pošti',
  reference: 'SI00 014-2026',
  amount: 12.5,
} as const

const PAYEE = { name: 'A & B d.o.o.', street: 'Lepa cesta 15', postalCity: '3698 Loški Potok', iban: 'SI56051008010486080', bankName: null, purposeCode: 'OTHR' }

describe('voucher order email', () => {
  it('has the bank details when bank transfer is ready', async () => {
    await sendVoucherOrderConfirmation({ ...ORDER, payee: PAYEE })
    expect(sent().html).toContain('A &amp; B d.o.o., Lepa cesta 15, 3698 Loški Potok')
    expect(sent().html).toContain('SI56 0510 0801 0486 080')
    expect(sent().html).toContain('SI00 014-2026')
    expect(sent().html).toMatch(/12,50\s€/)
  })

  it('promises instructions instead when it is not', async () => {
    await sendVoucherOrderConfirmation({ ...ORDER, payee: null })
    expect(sent().html).not.toContain('IBAN')
    expect(sent().html).toContain('Navodila za plačilo')
  })
})

const BOOKING = { to: 'guest@example.com', firstName: '<b>Ana</b>', restaurantName: 'Test', date: '2026-12-07', slot: '19:30', partySize: 2, bookingNumber: 31 }

describe('booking email', () => {
  it.each([
    ['sl', 'Prejeli smo vašo rezervacijo – Test', 'ponedeljek, 7. december 2026', 'Termin še ni potrjen.'],
    ['en', 'We received your booking request – Test', '7 December 2026', 'not confirmed yet'],
    ['it', 'Abbiamo ricevuto la vostra richiesta di prenotazione – Test', 'lunedì 7 dicembre 2026', 'non è ancora confermato'],
    ['de', 'Wir haben Ihre Reservierungsanfrage erhalten – Test', 'Montag, 7. Dezember 2026', 'noch nicht bestätigt'],
  ] as const)('is in %s and does not claim the table is confirmed', async (language, subject, date, notConfirmed) => {
    await sendBookingReceived({ ...BOOKING, language })
    expect(sent().subject).toBe(subject)
    for (const body of [sent().html, sent().text]) {
      expect(body).toContain(date)
      expect(body).toContain(notConfirmed)
    }
    expect(sent().html).not.toContain('<b>Ana</b>')
  })
})

describe('voucher ready email', () => {
  it('has a different text for each language', async () => {
    const subjects = new Set<string>()
    for (const language of LANGUAGES) {
      send.mockReset()
      await sendVoucherActivation({ to: 'a@b.si', buyerName: 'Ana', restaurantName: 'Test', code: '#1', language, item: 'x', expiresAt: 'y', deliveryType: 'digital' })
      subjects.add(sent().subject)
    }
    expect(subjects.size).toBe(LANGUAGES.length)
  })
})
