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

// ─── The website (#70) ───────────────────────────────────────────────────────

/** Email, envelope by post, pickup at the desk. */
export const DELIVERIES = ['digital', 'physical', 'pickup'] as const
export type Delivery = (typeof DELIVERIES)[number]

export const MIN_GUESTS = 2
export const MAX_GUESTS = 4
export const MAX_NIGHTS = 3
/** The room is for two. */
export const STAY_GUESTS = 2

/** The part of the settings guests may see. */
export type VoucherOffer = Pick<
  VoucherSettings,
  | 'offer_menu' | 'offer_wine' | 'offer_stay' | 'offer_value' | 'offer_post' | 'offer_pickup'
  | 'menu_5_cents' | 'menu_7_cents' | 'menu_9_cents' | 'wine_glass_cents' | 'night_cents' | 'post_cents'
  | 'value_min_cents' | 'value_max_cents' | 'value_step_cents' | 'pairings'
>

const INTERNAL = ['order_days', 'receipt_title', 'mail_buyer', 'practice']
export const voucherOffer = (settings: VoucherSettings) => Object.fromEntries(Object.entries(settings).filter(([key]) => !INTERNAL.includes(key))) as VoucherOffer

export const menuPrice = (offer: VoucherOffer, courses: Courses) => offer[`menu_${courses}_cents`]

/** Whole steps from the lowest value up. */
export const isOfferedValue = ({ value_min_cents: min, value_max_cents: max, value_step_cents: step }: VoucherOffer, cents: number) =>
  Number.isInteger(cents) && cents >= min && cents <= max && (cents - min) % step === 0

/** Whether a menu can have so many glasses; the number: it takes a menu with that many courses. */
export function glassesState(offer: VoucherOffer, courses: Courses, glasses: Glasses): 'ok' | 'off' | Courses {
  if (offer.pairings[courses].includes(glasses)) return 'ok'
  if (possibleGlasses(courses).includes(glasses)) return 'off'
  return COURSES.find((longer) => longer > courses && offer.pairings[longer].includes(glasses)) ?? 'off'
}

export type MenuOrder = { kind: 'menu'; courses: Courses; guests: number; glasses: Glasses | 0; wine_guests: number; nights: number }
export type ValueOrder = { kind: 'value'; value_cents: number }
export type VoucherOrder = (MenuOrder | ValueOrder) & { delivery: Delivery }

/** What can't be ordered (any more), so the page can name it; null when everything is on offer. */
export type Refusal = 'menu' | 'guests' | 'wine' | 'stay' | 'value' | 'post' | 'pickup'

export function refusedPart(offer: VoucherOffer, order: VoucherOrder): Refusal | null {
  if (order.delivery === 'physical' && !offer.offer_post) return 'post'
  if (order.delivery === 'pickup' && !offer.offer_pickup) return 'pickup'
  if (order.kind === 'value') return offer.offer_value && isOfferedValue(offer, order.value_cents) ? null : 'value'

  const { courses, guests, glasses, wine_guests, nights } = order
  if (!offer.offer_menu) return 'menu'
  if (guests < MIN_GUESTS || guests > MAX_GUESTS) return 'guests'
  if (glasses > 0 && (!offer.offer_wine || glassesState(offer, courses, glasses as Glasses) !== 'ok' || wine_guests < 1 || wine_guests > guests)) return 'wine'
  if (nights > 0 && (!offer.offer_stay || guests !== STAY_GUESTS || nights > MAX_NIGHTS)) return 'stay'
  return null
}

/**
 * A menu with wine is sold as one package per person, also on the receipt: that is why it has one VAT rate (client, 8 Dec 2026).
 * When only some of the guests take wine, there are two packages.
 */
export function menuPackages({ guests, glasses, wine_guests }: Pick<MenuOrder, 'guests' | 'glasses' | 'wine_guests'>, menu: number, wine: number) {
  const withWine = glasses ? Math.min(wine_guests, guests) : 0
  return [{ glasses, count: withWine, unit: menu + wine }, { glasses: 0 as const, count: guests - withWine, unit: menu }].filter(({ count }) => count > 0)
}

/** In cents, VAT included; only what costs something. */
export type PriceParts = Partial<Record<'menu' | 'wine' | 'stay' | 'value' | 'post', number>>

export function voucherPrice(offer: VoucherOffer, order: VoucherOrder): { parts: PriceParts; total: number } {
  const all: PriceParts = {
    ...(order.kind === 'value'
      ? { value: order.value_cents }
      : {
          menu: menuPrice(offer, order.courses) * order.guests,
          wine: offer.wine_glass_cents * order.glasses * (order.glasses ? order.wine_guests : 0),
          stay: offer.night_cents * order.nights,
        }),
    post: order.delivery === 'physical' ? offer.post_cents : 0,
  }
  const parts = Object.fromEntries(Object.entries(all).filter(([, cents]) => cents > 0)) as PriceParts
  return { parts, total: Object.values(parts).reduce((sum, cents) => sum + cents, 0) }
}

/** 'DM-2026-36'; the database formats the real ones the same way. */
export const voucherNumber = (year: string, number: number) => `DM-${year}-${String(number).padStart(2, '0')}`
