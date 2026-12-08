import { describe, expect, it } from 'vitest'
import { documentFileName, documentLines, vatRows, voucherDocument, voucherDocuments, type DocumentVoucher, type Seller } from './documents'

const SELLER: Seller = { name: 'Gostilna', phone: null, email: null, business_name: 'Gostilna d.o.o.', address: 'Trg 1', postal_code: '6000', city: 'Koper', vat_id: 'SI12345678', bank_name: null, bank_iban: 'SI56191000000123438', upn_purpose_code: null }
const ORDER: DocumentVoucher = {
  type: 'experience_menu', amount: null, courses: 7, guests: 2, wines: 3, wine_guests: 2, nights: 2, price_cents: 57600, price_parts: { menu: 17000, wine: 3600, stay: 36000, post: 1000 },
  order_number: 'PR-2026-12', voucher_number: null, code: 'PR-2026-12', status: 'awaiting_payment', is_gift: false, is_practice: false, buyer_name: 'Ana Novak', buyer_email: 'ana@example.com',
  delivery_address: { street: 'Pot 2', postal_code: '1000', city: 'Ljubljana' }, created_at: '2026-12-31T23:30:00Z', pay_until: '2027-01-14', paid_on: null, issued_at: null, seller: SELLER, receipt: null, lines: null,
}
const paid = (title: 'racun' | 'predracun', changes: Partial<DocumentVoucher> = {}): DocumentVoucher => ({
  ...ORDER, status: 'paid', voucher_number: 'DM-2027-01', code: 'DM-2027-01', paid_on: '2027-01-05', issued_at: '2027-01-05T10:00:00Z', receipt: { title, seller: { ...SELLER, business_name: 'Nova d.o.o.' } }, ...changes,
})

describe('which papers there are', () => {
  it('follows the payment and the setting', () => {
    expect(voucherDocuments(ORDER)).toEqual({ bon: 'later', predracun: 'open', racun: 'later' })
    expect(voucherDocuments(paid('racun'))).toEqual({ bon: 'ready', predracun: 'closed', racun: 'paid' })
    expect(voucherDocuments(paid('racun', { status: 'redeemed' }))).toEqual({ predracun: 'closed', racun: 'paid' })
    expect(voucherDocuments(paid('predracun'))).toEqual({ bon: 'ready', predracun: 'paid' })
  })
  it('a voucher issued already paid has a receipt, whatever the setting', () => {
    for (const title of ['racun', 'predracun'] as const) expect(voucherDocuments(paid(title, { order_number: null }))).toEqual({ bon: 'ready', racun: 'paid' })
  })
  it('a gift has only the voucher; without a price or bank details there is no pro-forma', () => {
    expect(voucherDocuments({ ...ORDER, status: 'gift', is_gift: true })).toEqual({ bon: 'ready' })
    for (const changes of [{ price_cents: null }, { seller: { ...SELLER, bank_iban: null } }]) expect(voucherDocuments({ ...ORDER, ...changes })).toEqual({ bon: 'later' })
  })
  it('none for cancelled orders and redeemed gifts', () => {
    const none: Partial<DocumentVoucher>[] = [{ status: 'void' }, { seller: null }]
    for (const changes of none) expect(voucherDocuments({ ...ORDER, ...changes }), JSON.stringify(changes)).toEqual({})
    expect(voucherDocuments(paid('racun', { status: 'redeemed', is_gift: true }))).toEqual({})
  })
})

describe('what they say', () => {
  it('menus per person with the wine included, nights as quantity', () => {
    const lines = documentLines(ORDER)
    expect(lines).toEqual([
      { text: 'Degustacijski meni 7 hodov s 3 kozarci vina', count: 2, unit: 10300, cents: 20600, vat: 9.5 }, { text: 'Nočitev z zajtrkom', count: 2, unit: 18000, cents: 36000, vat: 9.5 }, { text: 'Tisk in poštnina', count: 1, unit: 1000, cents: 1000, vat: 9.5 },
    ])
    expect(lines.reduce((sum, { cents }) => sum + cents, 0)).toBe(ORDER.price_cents)
  })
  it('wine for one of two guests: two lines', () => {
    expect(documentLines({ ...ORDER, wine_guests: 1, nights: 0, price_parts: { menu: 13200, wine: 1800 }, courses: 5 })).toMatchObject([{ text: 'Degustacijski meni 5 hodov s 3 kozarci vina', count: 1, unit: 8400 }, { text: 'Degustacijski meni 5 hodov', count: 1, unit: 6600 }])
  })
  it('the client’s example: two menus with wine and a night cost 348 €', () => {
    expect(documentLines({ ...ORDER, courses: 5, nights: 1, price_parts: { menu: 13200, wine: 3600, stay: 18000 } }).map(({ count, cents }) => [count, cents])).toEqual([[2, 16800], [1, 18000]])
  })
  it('a value voucher has no VAT at the sale, its postage has 22 %', () => {
    const lines = documentLines({ ...ORDER, type: 'value', amount: 150, price_cents: 16000, price_parts: { value: 15000, post: 1000 } })
    expect(lines).toMatchObject([{ text: expect.stringMatching(/^Darilni bon v vrednosti 150,00/), cents: 15000, vat: null }, { cents: 1000, vat: 22 }])
    expect(vatRows(lines)).toEqual([{ rate: 22, gross: 1000, net: 820, vat: 180 }, { rate: null, gross: 15000, net: 15000, vat: 0 }])
    expect(documentLines({ ...ORDER, type: 'value', amount: 100, price_cents: 10000, price_parts: null })).toMatchObject([{ cents: 10000, vat: null }])
  })
  it('takes the VAT out of the price', () => expect(vatRows(documentLines(ORDER))).toEqual([{ rate: 9.5, gross: 57600, net: 52603, vat: 4997 }]))
  it('prints the lines that were saved, whatever the rules say today', () => {
    const lines = [{ text: 'Staro', count: 1, unit: 57600, cents: 57600, vat: 22 }]
    expect(voucherDocument('predracun', { ...ORDER, lines })!.lines).toEqual(lines)
  })
  it('the pro-forma asks for the payment on the day of the order in Ljubljana, and only while it is open', () => {
    const open = voucherDocument('predracun', ORDER)!
    expect(open).toMatchObject({ title: 'PREDRAČUN', number: 'PR-2026-12', payUntil: '2027-01-01', paidOn: null, payment: { details: { amountCents: 57600, reference: 'SI001-2026-12', dueDate: '2027-01-01' } }, seller: { business_name: 'Gostilna d.o.o.' } })
    expect(voucherDocument('predracun', paid('racun'))).toMatchObject({ state: 'closed', payment: null, payUntil: null, paidOn: '2027-01-05' })
    expect(voucherDocument('racun', ORDER)).toBeNull()
  })
  it('the receipt has the voucher number and the details of the payment day', () => {
    expect(voucherDocument('racun', paid('racun'))).toMatchObject({ title: 'RAČUN', number: 'DM-2027-01', state: 'paid', payment: null, seller: { business_name: 'Nova d.o.o.' }, buyer: { address: ['Pot 2', '1000 Ljubljana'] } })
    expect(voucherDocument('racun', paid('predracun'))).toBeNull()
  })
  it('file names', () => expect([documentFileName('racun', { number: 'DM-2027-01' }), documentFileName('predracun', { number: '#012-2026' })]).toEqual(['RACUN-DM-2027-01.pdf', 'PREDRACUN-012-2026.pdf']))
})
