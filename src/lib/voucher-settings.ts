import type { DeliveryType, VoucherType } from '@/services/manager/vouchers/types'

/** What a restaurant sells as vouchers, and for how much (#69). Saved in `voucher_settings`; without a row the defaults count. */

export const COURSES = [5, 7, 9] as const
export type Courses = (typeof COURSES)[number]
export const GLASSES = [3, 5, 7] as const
export type Glasses = (typeof GLASSES)[number]
/** Glasses of wine a menu is long enough for: 5 courses 3, 7 courses up to 5, 9 courses up to 7. */
export const possibleGlasses = (courses: Courses) => GLASSES.filter((glasses) => glasses <= courses - 2)
export type Pairings = Record<Courses, Glasses[]>

export type VoucherSettings = {
  /** For the website; staff can always issue everything. */
  offer_menu: boolean
  offer_wine: boolean
  offer_stay: boolean
  offer_value: boolean
  offer_post: boolean
  offer_pickup: boolean
  /** Per guest */
  menu_5_cents: number
  menu_7_cents: number
  menu_9_cents: number
  /** Per glass and guest */
  wine_glass_cents: number
  /** The room, per night */
  night_cents: number
  post_cents: number
  value_min_cents: number
  value_max_cents: number
  value_step_cents: number
  pairings: Pairings
  /** After this many days an unpaid order is cancelled (#73). */
  order_days: number
  /** racun: a receipt at payment. predracun: the pro-forma, marked paid, is the receipt. Used by the documents (#71). */
  receipt_title: 'racun' | 'predracun'
  /** The email after a website order. */
  mail_buyer: boolean
  /** New vouchers are samples: VZOREC numbers, never counted, can be deleted. */
  practice: boolean
}

/** The client's prices; the table has the same. */
export const VOUCHER_DEFAULTS: VoucherSettings = {
  offer_menu: true, offer_wine: true, offer_stay: true, offer_value: true, offer_post: true, offer_pickup: true,
  menu_5_cents: 6600, menu_7_cents: 8500, menu_9_cents: 9900, wine_glass_cents: 600, night_cents: 18000, post_cents: 1000,
  value_min_cents: 5000, value_max_cents: 100000, value_step_cents: 5000,
  pairings: { 5: [3], 7: [3, 5], 9: [3, 5, 7] },
  order_days: 14, receipt_title: 'racun', mail_buyer: true, practice: false,
}

export const VOUCHER_SETTINGS_COLUMNS = Object.keys(VOUCHER_DEFAULTS).join(', ')

/** What the website offers: the old order page (until #70) and its route use the same. */
export type VoucherOffer = { types: VoucherType[]; deliveries: DeliveryType[]; canAddStay: boolean; value: { min: number; max: number; step: number } }

export function voucherOffer(settings: VoucherSettings): VoucherOffer {
  const types: [VoucherType, boolean][] = [
    ['value', settings.offer_value], ['experience_menu', settings.offer_menu], ['wine_pairing', settings.offer_wine], ['hotel_addon', settings.offer_stay],
  ]
  return {
    types: types.filter(([, isOn]) => isOn).map(([type]) => type),
    deliveries: settings.offer_post ? ['digital', 'print', 'physical'] : ['digital', 'print'],
    canAddStay: settings.offer_stay,
    value: { min: settings.value_min_cents, max: settings.value_max_cents, step: settings.value_step_cents },
  }
}

/** Whole steps from the lowest value up. */
export function isOfferedValue({ min, max, step }: VoucherOffer['value'], cents: number): boolean {
  return Number.isInteger(cents) && cents >= min && cents <= max && (cents - min) % step === 0
}

type Order = { type: VoucherType; amount: number | null; hotel_addon: boolean; delivery_type: DeliveryType }

export function isOffered(offer: VoucherOffer, order: Order): boolean {
  return offer.types.includes(order.type) && offer.deliveries.includes(order.delivery_type)
    && (!order.hotel_addon || offer.canAddStay)
    && (order.type !== 'value' || isOfferedValue(offer.value, Math.round((order.amount ?? 0) * 100)))
}

/** 'DM-2026-36'; the database formats the real ones the same way. */
export const voucherNumber = (year: string, number: number) => `DM-${year}-${String(number).padStart(2, '0')}`
