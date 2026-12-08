import { describe, expect, it } from 'vitest'
import { isInVoucherTab, searchVouchers, voucherFigures, voucherLines, voucherNumberText, voucherSummary, VOUCHER_TABS } from './list'
import type { Voucher } from './types'

const VOUCHER = {
  type: 'experience_menu', courses: 7, guests: 2, wines: 3, wine_guests: 2, nights: 1, hotel_addon: false, status: 'paid', is_gift: false, is_practice: false, price_cents: 39600, price_parts: { menu: 17000, wine: 3600, stay: 18000, post: 1000 },
  paid_on: '2026-12-08', order_number: 'PR-2026-12', voucher_number: 'DM-2026-36', buyer_name: 'Špela Žagar', buyer_email: 'spela@example.com', buyer_phone: '+386 41 552 019', recipient_name: 'Žiga Đurić',
} as Voucher
const voucher = (changes: Partial<Voucher> = {}): Voucher => ({ ...VOUCHER, ...changes })

describe('the numbers above the list', () => {
  const figures = (...list: Partial<Voucher>[]) => voucherFigures(list.map(voucher), '2026-12-08')

  it('open value is what can still be used, without postage', () => {
    expect(figures({}, { status: 'redeemed' }, { status: 'awaiting_payment', paid_on: null }).open).toEqual({ count: 1, cents: 38600 })
  })
  it('paid counts redeemed ones too, but no cancelled ones, gifts, samples or other years', () => {
    const { paidThisYear, soldToday, awaiting, gifts } = figures(
      {}, { status: 'redeemed', paid_on: '2026-01-01' }, { status: 'void' }, { status: 'gift', is_gift: true, paid_on: null }, { status: 'redeemed', is_gift: true, paid_on: null },
      { is_practice: true }, { paid_on: '2025-12-31' }, { status: 'awaiting_payment', paid_on: null },
    )
    expect(paidThisYear).toEqual({ count: 2, cents: 79200 })
    expect(soldToday).toEqual({ count: 1, cents: 39600 })
    expect(awaiting).toEqual({ count: 1, cents: 39600 })
    expect(gifts).toBe(1)
  })
  it('a voucher without a price counts as one without money', () => expect(figures({ price_cents: null, price_parts: null }).open).toEqual({ count: 1, cents: 0 }))
})

it('every voucher is in exactly one tab besides All', () => {
  for (const status of ['awaiting_payment', 'paid', 'gift', 'redeemed', 'void'] as const) expect(VOUCHER_TABS.filter((tab) => isInVoucherTab({ status }, tab))).toHaveLength(2)
})

it.each(['pr-2026-12', 'DM-2026-36', 'zagar spela', 'ziga', 'SPELA@', '041 552', '+386 41 552 019'])('search finds %s', (query) => {
  expect(searchVouchers([VOUCHER], query)).toHaveLength(1)
})
it('search leaves out the rest', () => {
  for (const query of ['Novak', 'DM-2026-37', '999 999']) expect(searchVouchers([VOUCHER], query)).toHaveLength(0)
  expect(searchVouchers([VOUCHER], ' ')).toHaveLength(1)
})

it('says why there is no voucher number', () => {
  expect(voucherNumberText(VOUCHER)).toEqual({ text: 'DM-2026-36', isNumber: true })
  expect(voucherNumberText({ voucher_number: null, status: 'awaiting_payment' }).text).toBe('After payment')
  expect(voucherNumberText({ voucher_number: null, status: 'void' }).text).toBe('Never got one')
})

it('says what was bought', () => {
  expect(voucherSummary(VOUCHER)).toEqual({ name: '7-course menu', detail: '2 guests · 3 glasses · 1 night' })
  expect(voucherSummary(voucher({ wine_guests: 1, nights: 0 })).detail).toBe('2 guests · 3 glasses for 1')
})

it('the lines add up to the price, a menu with wine is one of them', () => {
  expect(voucherLines(VOUCHER)).toEqual([{ text: '7-course menu with 3 glasses × 2', cents: 20600 }, { text: 'Overnight stay × 1', cents: 18000 }, { text: 'Printing and postage', cents: 1000 }])
  const mixed = voucherLines(voucher({ wine_guests: 1, price_parts: { menu: 17000, wine: 1800 } }))
  expect(mixed).toEqual([{ text: '7-course menu with 3 glasses × 1', cents: 10300 }, { text: '7-course menu × 1', cents: 8500 }])
  expect(voucherLines(voucher({ price_parts: null }))).toEqual([])
})
