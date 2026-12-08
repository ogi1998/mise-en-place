import { describe, expect, it } from 'vitest'
import { LANGUAGES } from '@/lib/i18n/languages'
import { fittingSize, voucherCard, type CardVoucher } from './card'
import type { Seller } from './documents'

const SELLER: Seller = { name: 'Gostilna', phone: '+386 1', email: null, business_name: 'Gostilna d.o.o.', address: 'Trg 1', postal_code: '6000', city: 'Koper', vat_id: null, bank_name: null, bank_iban: null, upn_purpose_code: null }
const VOUCHER: CardVoucher = {
  type: 'experience_menu', amount: null, courses: 7, guests: 2, wines: 5, wine_guests: 2, nights: 1, price_cents: 41000, price_parts: null, order_number: 'PR-2026-12', voucher_number: 'DM-2026-11', code: 'DM-2026-11',
  status: 'paid', is_gift: false, is_practice: false, buyer_name: 'Ana Novak', buyer_email: 'ana@example.com', delivery_address: null, created_at: '2026-12-01T10:00:00Z', pay_until: null, paid_on: '2026-12-08', issued_at: '2026-12-07T23:30:00Z',
  seller: { ...SELLER, name: 'Staro ime' }, receipt: { title: 'racun', seller: SELLER }, lines: null, language: 'sl', hotel_addon: false, delivery_type: 'digital', dedication: null, expires_at: '2027-06-08T21:59:59Z',
}
const card = (changes: Partial<CardVoucher> = {}) => voucherCard({ ...VOUCHER, ...changes })!

describe('the voucher itself', () => {
  it('only once it is paid, or a gift', () => {
    for (const status of ['awaiting_payment', 'redeemed', 'void'] as const) expect(voucherCard({ ...VOUCHER, status })).toBeNull()
    expect(card({ status: 'gift', is_gift: true, receipt: null, price_cents: null }).name).toBe('Staro ime')
  })
  it('staff can preview it before the payment, marked', () => {
    const order = { ...VOUCHER, status: 'awaiting_payment' as const, voucher_number: null, code: 'PR-2026-12', receipt: null, expires_at: null }
    expect(voucherCard(order, true)).toMatchObject({ number: 'PR-2026-12', mark: 'NEPLAČANO' })
    expect(voucherCard({ ...VOUCHER, status: 'void' }, true)).toBeNull()
    expect(card().mark).toBeNull()
    expect(card({ is_practice: true }).mark).toBe('VZOREC')
  })
  it('says what the client’s artwork says', () => {
    expect(card()).toMatchObject({ name: 'Gostilna', big: ['7 HODNI', 'DEGUSTACIJSKI', 'MENI'], wine: { lines: ['S PETIMI', 'KOZARCI VIN'], row: 2 }, stay: ['& NOČITEV', 'Z ZAJTRKOM'], issued: 'Koper, 8. 12. 2026', contact: ['+386 1', 'Trg 1, 6000 Koper'] })
    expect(card({ language: 'it', nights: 2 })).toMatchObject({ big: ['MENU', 'DEGUSTAZIONE', '7 PORTATE'], wine: { row: 0 }, stay: ['& 2 PERNOTTAMENTI', 'CON COLAZIONE'] })
    expect(card({ wines: null, nights: 0 })).toMatchObject({ wine: null, stay: null })
  })
  it('has the number and the last day in every language, the tourist tax only with a stay', () => {
    for (const language of LANGUAGES) {
      expect(card({ language }).small.join(' ')).toMatch(/2027.*DM-2026-11/)
      expect(card({ language }).small).toHaveLength(4)
      expect(card({ language, nights: 0 }).small).toHaveLength(3)
    }
    expect(card().small[1]).toBe('Bon velja za 2 osebi. Velja do: 8. 6. 2027')
  })
  it('says when the wine is not for everyone', () => {
    expect(card({ wine_guests: 1 }).small[1]).toContain('Vino za 1 osebo.')
    expect(card().small[1]).not.toContain('Vino')
  })
  it('a value voucher shows its value, never what was paid with postage', () => {
    expect(card({ type: 'value', amount: 150, price_cents: 16000, guests: null, wines: null, nights: null })).toMatchObject({ big: ['DARILNI BON', 'V VREDNOSTI', expect.stringMatching(/^150\s€$/)], wine: null, stay: null })
    expect(card({ type: 'value', amount: 1250.5, language: 'en' }).big[2]).toBe('€1,250.50')
  })
  it('prints the dedication in place of the greeting, without emoji and line breaks, and never the buyer', () => {
    expect(card({ dedication: 'Vse najboljše! 🎉❤️\n\nMama in oče 1\nin Bor' }).greeting).toEqual({ title: null, text: 'Vse najboljše! Mama in oče 1 in Bor' })
    expect(card({ dedication: 'Draga Tina,\nvse najboljše' }).greeting).toEqual({ title: 'Draga Tina,', text: 'vse najboljše' })
    expect(card({ dedication: '🎉' }).greeting.title).not.toBeNull()
    const withRecipient = { ...VOUCHER, recipient_name: 'Žiga' }
    expect(JSON.stringify(voucherCard(withRecipient))).not.toContain('Žiga')
    expect(JSON.stringify(card())).not.toMatch(/Ana|410/)
  })
  it('a letter for email, a card for post and pickup', () => {
    expect((['digital', 'print', 'physical', 'pickup'] as const).map((delivery_type) => card({ delivery_type }).format)).toEqual(['letter', 'letter', 'card', 'card'])
  })
})

it('makes long texts smaller', () => {
  const size = (length: number) => fittingSize('a'.repeat(length), 122, 18, { max: 13.5, min: 6.5 })
  expect(size(40)).toBe(13.5)
  expect(size(500)).toBeLessThan(size(250))
  expect(size(500)).toBeGreaterThan(6.5)
})
