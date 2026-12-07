import { afterEach, describe, expect, it, vi } from 'vitest'
import { LANGUAGES, type Language } from '@/lib/i18n/languages'
import { eventCancelled, onWaitingList, ownerNewSignup, ownerPaymentTooLate, ownerPlaceFree, ownerTellThemYourself, paymentTooLate, placeHeld, signedUp, type SignupMessageData } from './event-content'
import { renderEmail, type EmailContent } from './layout'

const SIGNUP: SignupMessageData = {
  reference: 'T-2026-0042', name: 'Žiga TYPEDlast', email: 'ziga@example.com', phone: '+386 41 123 456', note: 'TYPEDnote', language: 'sl',
  places: 2, amount_cents: 9000, paid_at: null, hold_expires_at: '2026-12-10T22:59:59.999Z', arrival_time: null, access_token: 'a1'.repeat(32),
  event: { id: 'e1', name: 'Večer <tartufov>', names: { en: 'Truffle evening' }, date: '2026-12-20', time_start: '19:00:00' },
}
const PAYEE = { name: 'A & B d.o.o.', street: 'Lepa cesta 15', postalCity: '3698 Loški Potok', iban: 'SI56051008010486080', bankName: null, purposeCode: 'OTHR' }
const signup = (changes: Partial<SignupMessageData> = {}) => ({ ...SIGNUP, ...changes })

const render = (content: EmailContent) => {
  const { html, text } = renderEmail(content, 'Test', 'sl')
  return { html, text: text.replace(/ /g, ' '), all: [content.subject, html, text].join('\n') }
}

describe('guest messages', () => {
  const all = (language: Language) => [
    placeHeld(signup({ language }), PAYEE), placeHeld(signup({ language }), null), signedUp(signup({ language })), onWaitingList(signup({ language })),
    eventCancelled(signup({ language })), eventCancelled(signup({ language, paid_at: '2026-12-08T10:00:00Z' })), paymentTooLate(signup({ language })),
  ]

  it.each(LANGUAGES)('in %s: complete, and never what a visitor typed', (language) => {
    for (const message of all(language)) {
      const { all: everything, text } = render(message)
      expect(everything).not.toContain('TYPED')
      expect(everything).not.toMatch(/b(undefined|null|NaN)b/)
      for (const part of ['Žiga', 'T-2026-0042', '19:00', '2026']) expect(text).toContain(part)
    }
  })

  it('use the event’s name in the guest’s language, otherwise Slovenian', () => {
    expect(eventCancelled(signup({ language: 'en' })).subject).toBe('Cancelled: Truffle evening')
    expect(eventCancelled(signup({ language: 'de' })).subject).toBe('Abgesagt: Večer <tartufov>')
    expect(render(signedUp(signup())).html).toContain('Večer &lt;tartufov&gt;')
  })

  it('a held place says how much, where to and until when', () => {
    const { text } = render(placeHeld(signup(), PAYEE))
    for (const part of ['90,00 €', 'SI56 0510 0801 0486 080', 'SI00 2026-0042', 'Prijava T-2026-0042', '10. december 2026']) expect(text).toContain(part)
    const without = placeHeld(signup(), null)
    expect(without.block).toBeUndefined()
    expect(render(without).text).not.toContain('IBAN')
  })

  it('only the held place asks for money', () => {
    for (const message of all('sl').slice(2)) expect(render(message).text).not.toContain('IBAN')
  })

  it('a cancelled event tells payers about the refund and others not to pay', () => {
    const note = (changes: Partial<SignupMessageData>) => eventCancelled(signup({ language: 'en', ...changes })).note
    expect(note({ paid_at: '2026-12-08T10:00:00Z' })).toContain('refund')
    expect(note({})).toContain('please do not')
    expect(note({ amount_cents: 0 })).toBe('Questions? Contact the restaurant.')
  })

  describe('the private link', () => {
    afterEach(() => vi.unstubAllEnvs())

    it('is in the emails of signups that are still on, in the guest’s language', () => {
      vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'example.com')
      const url = `https://example.com/s/${'a1'.repeat(32)}?lang=de`
      const [held, heldWithoutBank, signed, waiting, ...over] = all('de')
      for (const message of [held, heldWithoutBank, signed, waiting]) expect(message.link).toEqual({ label: 'Anmeldung öffnen', url })
      for (const message of over) expect(message.link).toBeUndefined()
      expect(held.note).toContain('QR')
      expect(heldWithoutBank.note).not.toContain('QR')
    })

    it('never goes to the owner', () => {
      vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'example.com')
      expect(render(ownerPaymentTooLate(signup(), true)).all).not.toContain('a1a1')
    })
  })

  it('shows the guest’s own arrival time', () => expect(render(signedUp(signup({ arrival_time: '20:30:00' }))).text).toContain('20:30'))
})

describe('owner notices', () => {
  it('a new signup says what happens next', () => {
    const held = render(ownerNewSignup(signup(), 'held', true)).text
    for (const part of ['Mesto držimo do: 10. december 2026', '90,00 €', 'TYPEDlast', 'TYPEDnote', 'T-2026-0042']) expect(held).toContain(part)
    expect(held).not.toContain('Obvestite ga sami')
    expect(ownerNewSignup(signup(), 'waiting', true).subject).toBe('Nov gost na čakalni listi: Večer <tartufov>')
    const free = render(ownerNewSignup(signup({ amount_cents: 0, hold_expires_at: null }), 'confirmed', false)).text
    expect(free).toContain('Plačila ni')
    expect(free).toContain('Obvestite ga sami')
    expect(free).not.toContain('€')
  })

  it('a free place names who is next', () => {
    const { text } = render(ownerPlaceFree(SIGNUP.event, 3, { name: 'Ana Kovač', places: 2 }))
    for (const part of ['Sproščena mesta: 3', 'Prvi na čakalni listi: Ana Kovač', 'Želi mest: 2']) expect(text).toContain(part)
  })

  it('a late payment has everything to refund it, and says if the guest doesn’t know', () => {
    const { text } = render(ownerPaymentTooLate(signup(), false))
    for (const part of ['90,00 €', 'TYPEDlast', 'TYPEDnote', '+386 41 123 456', 'Obvestite ga sami']) expect(text).toContain(part)
    expect(render(ownerPaymentTooLate(signup(), true)).text).not.toContain('Obvestite ga sami')
  })

  it('lists whom a cancellation didn’t reach', () => {
    const { text } = render(ownerTellThemYourself(SIGNUP.event, [signup(), signup({ name: 'Brez', phone: null, email: null })]))
    expect(text).toContain('Žiga TYPEDlast: +386 41 123 456\nziga@example.com')
    expect(text).toContain('Brez: brez kontakta')
  })
})
