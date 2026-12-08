import { describe, expect, it } from 'vitest'
import { VOUCHER_CARD_TEXTS } from '@/lib/i18n/voucher-card'
import { VOUCHER_DEFAULTS } from '@/lib/voucher-settings'
import type { VoucherDraft } from '@/schemas/manager/voucher-draft'
import { changeDraft, draftCard, draftRow, emptyDraft, missingParts, readDraft, staffOffer } from './draft'

const TODAY = '2026-12-08'
const OFFER = staffOffer({ ...VOUCHER_DEFAULTS, offer_menu: false, offer_post: false, offer_stay: false, offer_wine: false, pairings: { 5: [], 7: [], 9: [] } })
const draft = (changes: Partial<VoucherDraft> = {}): VoucherDraft => ({ ...emptyDraft(OFFER, TODAY), name: 'Ana Novak', email: 'Ana@x.si ', ...changes })
const missing = (changes: Partial<VoucherDraft>) => missingParts(draft(changes), OFFER, TODAY)

describe('what is missing', () => {
  it('nothing for a complete one, also with what is switched off for the website', () => {
    expect(missing({})).toEqual([])
    expect(missing({ glasses: 5, nights: 3, delivery: 'physical', street: 'Trg 1', postal_code: '6000', city: 'Koper' })).toEqual([])
  })
  it('an email only when the buyer gets one', () => {
    expect(missing({ email: ' ' })).toHaveLength(1)
    expect(missing({ email: '', mail_buyer: false })).toEqual([])
    expect(missing({ email: 'ana@', mail_buyer: false })).toEqual(['a correct email'])
  })
  it('the address only for the post', () => {
    expect(missing({ delivery: 'physical' })).toEqual(['the street', 'the postcode', 'the town'])
    expect(missing({ delivery: 'pickup' })).toEqual([])
  })
  it('a day for the payment that is not in the future', () => {
    expect(missing({ is_paid: true })).toEqual([])
    for (const paid_on of ['', '2026-12-09']) expect(missing({ is_paid: true, paid_on })).toHaveLength(1)
    expect(missing({ is_paid: false, paid_on: '' })).toEqual([])
  })
  it('a value the settings allow', () => {
    expect(missing({ kind: 'value', value_cents: 15000 })).toEqual([])
    for (const value_cents of [0, 12300, 500000]) expect(missing({ kind: 'value', value_cents })).toEqual(['a value from €50 to €1,000, in steps of €50'])
  })
  it('a gift needs nobody', () => expect(missing({ is_gift: true, name: '', email: '' })).toEqual([]))
  it('a choice that can’t be, even if the page let it through', () => expect(missing({ courses: 5, glasses: 7 })).toHaveLength(1))
})

describe('one change', () => {
  it('a stay is for two', () => expect(changeDraft(draft({ guests: 4, wine_guests: 4 }), { nights: 1 })).toMatchObject({ guests: 2, wine_guests: 2 }))
  it('a shorter menu loses wine it has no courses for', () => expect(changeDraft(draft({ courses: 9, glasses: 7 }), { courses: 5 }).glasses).toBe(0))
  it('wine for everyone stays for everyone', () => {
    expect(changeDraft(draft({ guests: 2, wine_guests: 2 }), { guests: 3 }).wine_guests).toBe(3)
    expect(changeDraft(draft({ guests: 3, wine_guests: 1 }), { guests: 4 }).wine_guests).toBe(1)
  })
  it('a gift is not posted', () => expect(changeDraft(draft({ delivery: 'physical' }), { is_gift: true }).delivery).toBe('pickup'))
})

describe('what is saved', () => {
  it('the price from the settings, waiting for the payment or paid', () => {
    const row = draftRow(draft({ courses: 5, glasses: 3, wine_guests: 1, nights: 1, delivery: 'physical', street: 'Trg 1', postal_code: '6000', city: 'Koper' }), OFFER)
    expect(row).toMatchObject({ status: 'awaiting_payment', paid_on: null, price_cents: 34000, price_parts: { menu: 13200, wine: 1800, stay: 18000, post: 1000 }, buyer_email: 'ana@x.si', delivery_address: { street: 'Trg 1' } })
    expect(row.lines!.reduce((sum, { cents }) => sum + cents, 0)).toBe(34000)
    expect(draftRow(draft({ is_paid: true, paid_on: '2026-12-05' }), OFFER)).toMatchObject({ status: 'paid', paid_on: '2026-12-05', delivery_address: null })
  })
  it('a gift has no price, no receipt and no buyer', () => {
    expect(draftRow(draft({ is_gift: true, is_paid: true, gift_for: 'Tina', phone: '041' }), OFFER)).toMatchObject({ status: 'gift', price_cents: null, price_parts: null, lines: null, paid_on: null, buyer_email: '', buyer_phone: null, recipient_name: 'Tina' })
  })
  it('only text that is not our own greeting', () => {
    const text = (lines: VoucherDraft['lines']) => draftRow(draft({ lines }), OFFER).dedication
    expect(text(null)).toBeNull()
    expect(text([...VOUCHER_CARD_TEXTS.sl.greeting])).toBeNull()
    expect(text(['  ', ''])).toBeNull()
    expect(text(['Draga Tina,', 'vse najboljše'])).toBe('Draga Tina,\nvse najboljše')
    expect(text(['', 'vse najboljše'])).toBe('vse najboljše')
  })
})

it('the preview is marked, with both lines, and without what is only for staff', () => {
  const seller = { name: 'Gostilna', phone: null, email: null, business_name: null, address: null, postal_code: null, city: 'Koper', vat_id: null, bank_name: null, bank_iban: null, upn_purpose_code: null }
  const card = draftCard(draft({ lines: ['Draga Tina,', 'vse najboljše'], gift_for: 'ZAOSEBJE', note: 'ZAOSEBJE' }), OFFER, seller, TODAY)
  expect(card).toMatchObject({ mark: 'OSNUTEK', number: 'OSNUTEK', greeting: { title: 'Draga Tina,', text: 'vse najboljše' } })
  expect(JSON.stringify(card)).not.toMatch(/ZAOSEBJE|Ana/)
  expect(card.small.join()).toContain('8. 6. 2027')
})

it('reads older drafts, and starts again when nothing fits', () => {
  expect(readDraft({ name: 'Ana', courses: 9 }, OFFER, TODAY)).toMatchObject({ name: 'Ana', courses: 9, guests: 2 })
  expect(readDraft({ courses: 6 }, OFFER, TODAY)).toEqual(emptyDraft(OFFER, TODAY))
})
