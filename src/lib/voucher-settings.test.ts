import { describe, expect, it } from 'vitest'
import { voucherSettingsSchema } from '@/schemas/manager/settings/vouchers'
import { isOffered, isOfferedValue, VOUCHER_DEFAULTS, voucherNumber, voucherOffer } from './voucher-settings'

const order = (changes = {}) => ({ type: 'value' as const, amount: 100 as number | null, hotel_addon: false, delivery_type: 'digital' as const, ...changes })

describe('the offer on the website', () => {
  it.each([[5000, true], [10000, true], [100000, true], [4900, false], [7500, false], [105000, false], [0, false], [5000.5, false]])('a value voucher of %i cents: %s', (cents, ok) => {
    expect(isOfferedValue(voucherOffer(VOUCHER_DEFAULTS).value, cents)).toBe(ok)
  })
  it('has everything by default and nothing that is switched off', () => {
    const all = voucherOffer(VOUCHER_DEFAULTS)
    expect(all.types).toEqual(['value', 'experience_menu', 'wine_pairing', 'hotel_addon'])
    const menu = order({ type: 'experience_menu', amount: null, hotel_addon: true, delivery_type: 'physical' })
    expect(isOffered(all, menu)).toBe(true)
    for (const off of ['offer_menu', 'offer_stay', 'offer_post']) expect(isOffered(voucherOffer({ ...VOUCHER_DEFAULTS, [off]: false }), menu), off).toBe(false)
    expect(isOffered(voucherOffer({ ...VOUCHER_DEFAULTS, offer_value: false }), order())).toBe(false)
    expect(isOffered(all, order({ amount: 75 }))).toBe(false)
  })
})

describe('what staff can save', () => {
  const base = { ...VOUCHER_DEFAULTS, enabled: true, first_number: 36 }
  const wrong = (changes: object) => voucherSettingsSchema.safeParse({ ...base, ...changes }).error?.issues.map(({ path }) => path[0]) ?? []
  it('accepts the defaults, also without a first number', () => expect([wrong({}), wrong({ first_number: null })]).toEqual([[], []]))
  it.each([
    [{ menu_5_cents: 0 }, 'menu_5_cents'], [{ wine_glass_cents: NaN }, 'wine_glass_cents'], [{ post_cents: null }, 'post_cents'], [{ order_days: 6 }, 'order_days'], [{ order_days: 15 }, 'order_days'],
    [{ first_number: 0 }, 'first_number'], [{ first_number: 1.5 }, 'first_number'], [{ value_min_cents: 200000 }, 'value_max_cents'], [{ value_step_cents: 7000 }, 'value_step_cents'],
    [{ pairings: { 5: [5], 7: [], 9: [] } }, 'pairings'], [{ pairings: { 5: [], 7: [7], 9: [] } }, 'pairings'], [{ receipt_title: 'x' }, 'receipt_title'],
  ])('refuses %j', (changes, field) => expect(wrong(changes)).toEqual([field]))
  it('refuses fields of others', () => expect(voucherSettingsSchema.safeParse({ ...base, restaurant_id: 'x' }).success).toBe(false))
})

it('numbers have at least two digits', () => expect([voucherNumber('2026', 7), voucherNumber('2026', 136)]).toEqual(['DM-2026-07', 'DM-2026-136']))
