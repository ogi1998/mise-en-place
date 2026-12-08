import { describe, expect, it } from 'vitest'
import { voucherSettingsSchema } from '@/schemas/manager/settings/vouchers'
import { glassesState, isOfferedValue, menuPackages, menuPrice, refusedPart, VOUCHER_DEFAULTS, voucherNumber, voucherOffer, voucherPrice, type Delivery, type MenuOrder, type Pairings } from './voucher-settings'

const OFFER = voucherOffer(VOUCHER_DEFAULTS)
const menu = (changes: Partial<MenuOrder & { delivery: Delivery }> = {}) => ({ kind: 'menu' as const, courses: 7 as const, guests: 2, glasses: 3 as const, wine_guests: 2, nights: 0, delivery: 'digital' as const, ...changes })
const value = (value_cents: number, delivery: Delivery = 'digital') => ({ kind: 'value' as const, value_cents, delivery })

describe('the offer on the website', () => {
  it('shows guests no internal settings', () => expect(Object.keys(OFFER).filter((key) => ['practice', 'order_days', 'mail_buyer', 'receipt_title'].includes(key))).toEqual([]))
  it.each([[5000, true], [10000, true], [100000, true], [4900, false], [7500, false], [105000, false], [0, false], [5000.5, false]])('a value voucher of %i cents: %s', (cents, ok) => {
    expect(isOfferedValue(OFFER, cents)).toBe(ok)
  })
  it.each([[5, 3, 'ok'], [5, 5, 7], [5, 7, 9], [7, 5, 'ok'], [7, 7, 9], [9, 7, 'ok']] as const)('%i courses with %i glasses: %s', (courses, glasses, state) => expect(glassesState(OFFER, courses, glasses)).toBe(state))
  it('says not offered instead of naming a menu that doesn’t have it either', () => {
    const less = { ...OFFER, pairings: { 5: [], 7: [3], 9: [3, 5] } as Pairings }
    expect([glassesState(less, 5, 3), glassesState(less, 5, 7), glassesState(less, 7, 5), glassesState(less, 5, 5)]).toEqual(['off', 'off', 'off', 9])
  })
})

describe('an order', () => {
  it('is fine with everything on offer', () => {
    expect(refusedPart(OFFER, menu({ nights: 3, delivery: 'physical' }))).toBeNull()
    expect(refusedPart(OFFER, menu({ guests: 4, glasses: 5, wine_guests: 1, delivery: 'pickup' }))).toBeNull()
    expect(refusedPart(OFFER, value(20000))).toBeNull()
  })
  it('names what is wrong', () => {
    const cases: [Parameters<typeof refusedPart>[1], string][] = [
      [menu({ guests: 1 }), 'guests'], [menu({ guests: 5 }), 'guests'], [menu({ glasses: 7 }), 'wine'], [menu({ wine_guests: 3 }), 'wine'], [menu({ wine_guests: 0 }), 'wine'],
      [menu({ guests: 3, nights: 1 }), 'stay'], [menu({ nights: 4 }), 'stay'], [value(7500), 'value'],
    ]
    for (const [order, part] of cases) expect(refusedPart(OFFER, order), JSON.stringify(order)).toBe(part)
  })
  it('names what was switched off', () => {
    const order = menu({ nights: 1, delivery: 'physical' })
    for (const [key, part] of [['offer_menu', 'menu'], ['offer_wine', 'wine'], ['offer_stay', 'stay'], ['offer_post', 'post']]) expect(refusedPart({ ...OFFER, [key]: false }, order), key).toBe(part)
    expect(refusedPart({ ...OFFER, offer_pickup: false }, menu({ delivery: 'pickup' }))).toBe('pickup')
    expect(refusedPart({ ...OFFER, offer_value: false }, value(5000))).toBe('value')
  })
  it.each([[5, 0, 6600], [5, 3, 8400], [7, 0, 8500], [7, 3, 10300], [7, 5, 11500], [9, 0, 9900], [9, 3, 11700], [9, 5, 12900], [9, 7, 14100]] as const)('%i courses with %i glasses: the price on the client’s list', (courses, glasses, cents) => {
    expect(menuPackages({ guests: 2, glasses, wine_guests: 2 }, menuPrice(OFFER, courses), glasses * OFFER.wine_glass_cents)).toEqual([{ glasses, count: 2, unit: cents }])
    expect(voucherPrice(OFFER, menu({ courses, glasses, wine_guests: glasses ? 2 : 0 })).total).toBe(2 * cents)
  })
  it('wine for some: two packages', () => {
    expect(menuPackages({ guests: 3, glasses: 3, wine_guests: 1 }, 8500, 1800)).toEqual([{ glasses: 3, count: 1, unit: 10300 }, { glasses: 0, count: 2, unit: 8500 }])
  })
  it('costs what the settings say', () => {
    // 2 × 85 + 3 × 6 × 2 + 180 + 10
    expect(voucherPrice(OFFER, menu({ nights: 1, delivery: 'physical' }))).toEqual({ parts: { menu: 17000, wine: 3600, stay: 18000, post: 1000 }, total: 39600 })
    expect(voucherPrice(OFFER, menu({ guests: 4, glasses: 5, wine_guests: 1 }))).toEqual({ parts: { menu: 34000, wine: 3000 }, total: 37000 })
    expect(voucherPrice(OFFER, menu({ glasses: 0, wine_guests: 2, delivery: 'pickup' }))).toEqual({ parts: { menu: 17000 }, total: 17000 })
    expect(voucherPrice(OFFER, value(10000, 'physical'))).toEqual({ parts: { value: 10000, post: 1000 }, total: 11000 })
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
