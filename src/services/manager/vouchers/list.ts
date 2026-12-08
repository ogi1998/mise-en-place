import { matchesQuery } from '@/lib/matches'
import { plural } from '@/lib/plural'
import { menuPackages, type Glasses } from '@/lib/voucher-settings'
import type { SavedDraft } from './draft'
import type { Voucher } from './types'

export const VOUCHER_TABS = ['all', 'awaiting_payment', 'paid', 'gift', 'closed'] as const
export type VoucherTab = (typeof VOUCHER_TABS)[number]

/** Closed: redeemed or cancelled, nothing left to do. */
export const isInVoucherTab = ({ status }: Pick<Voucher, 'status'>, tab: VoucherTab) =>
  tab === 'all' || (tab === 'closed' ? status === 'redeemed' || status === 'void' : status === tab)

export const searchVouchers = (vouchers: Voucher[], query: string) =>
  vouchers.filter((voucher) => matchesQuery(query, [voucher.order_number, voucher.voucher_number, voucher.buyer_name, voucher.recipient_name, voucher.buyer_email], voucher.buyer_phone))

export const searchDrafts = (drafts: SavedDraft[], query: string) =>
  drafts.filter(({ draft }) => matchesQuery(query, ['Draft', draft.name, draft.email, draft.gift_for], draft.phone))

type Money = Pick<Voucher, 'status' | 'is_gift' | 'is_practice' | 'price_cents' | 'price_parts' | 'paid_on'>

const sum = (cents: number[]) => ({ count: cents.length, cents: cents.reduce((total, value) => total + value, 0) })

/** The numbers above the list. Samples never count, and gifts bring no money. `today`: 'YYYY-MM-DD'. */
export function voucherFigures(vouchers: Money[], today: string) {
  const real = vouchers.filter((voucher) => !voucher.is_practice)
  const sold = real.filter((voucher) => !voucher.is_gift)
  const price = ({ price_cents }: Money) => price_cents ?? 0
  return {
    /** What guests can still come and use, so without the postage. */
    open: sum(sold.filter(({ status }) => status === 'paid').map((voucher) => price(voucher) - (voucher.price_parts?.post ?? 0))),
    awaiting: sum(sold.filter(({ status }) => status === 'awaiting_payment').map(price)),
    gifts: real.filter(({ status }) => status === 'gift').length,
    paidThisYear: sum(sold.filter((voucher) => isSale(voucher) && voucher.paid_on!.startsWith(today.slice(0, 4))).map(price)),
    /** Paid today, not ordered today: an unpaid order is no sale yet (developer, 8 Dec 2026). */
    soldToday: sum(sold.filter((voucher) => isSale(voucher) && voucher.paid_on === today).map(price)),
  }
}
const isSale = ({ status, paid_on }: Money) => !!paid_on && (status === 'paid' || status === 'redeemed')

/** The voucher number in the list, or why there is none. */
export function voucherNumberText({ voucher_number, status }: Pick<Voucher, 'voucher_number' | 'status'>): { text: string; isNumber: boolean } {
  if (voucher_number) return { text: voucher_number, isNumber: true }
  return { text: status === 'awaiting_payment' ? 'After payment' : 'Never got one', isNumber: false }
}

/** What was bought: { name: '7-course menu', detail: '2 guests · 3 glasses · 1 night' } */
export function voucherSummary(voucher: Pick<Voucher, 'type' | 'courses' | 'guests' | 'wines' | 'wine_guests' | 'nights' | 'hotel_addon'>): { name: string; detail: string } {
  const { type, courses, guests, wines, wine_guests, nights } = voucher
  switch (type) {
    case 'value': return { name: 'Value voucher', detail: '' }
    case 'wine_pairing': return { name: 'Wine pairing', detail: wine_guests ? plural(wine_guests, 'guest') : '' }
    case 'hotel_addon': return { name: 'Hotel stay', detail: '' }
    case 'experience_menu': return {
      name: courses ? `${courses}-course menu` : 'Menu',
      detail: [
        guests && plural(guests, 'guest'),
        wines && `${wines} glasses${guests && wine_guests && wine_guests < guests ? ` for ${wine_guests}` : ''}`,
        nights ? plural(nights, 'night') : voucher.hotel_addon && 'hotel',
      ].filter(Boolean).join(' · '),
    }
  }
}

/** What the price is made of, as on the receipt but in English: a menu with wine is one price. Empty when only the total is known. */
export function voucherLines({ courses, guests, wines, wine_guests, nights, price_parts }: Pick<Voucher, 'courses' | 'guests' | 'wines' | 'wine_guests' | 'nights' | 'price_parts'>): { text: string; cents: number }[] {
  if (!price_parts) return []
  const { menu = 0, wine = 0, stay = 0, value = 0, post = 0 } = price_parts
  const people = guests || 1
  const packages = menu ? menuPackages({ guests: people, glasses: (wines ?? 0) as Glasses | 0, wine_guests: wine_guests ?? 0 }, menu / people, wine_guests ? wine / wine_guests : 0) : []
  return [
    { text: 'Value voucher', cents: value },
    ...packages.map(({ glasses, count, unit }) => ({ text: `${courses}-course menu${glasses ? ` with ${glasses} glasses` : ''} × ${count}`, cents: count * unit })),
    { text: `Overnight stay × ${nights}`, cents: stay },
    { text: 'Printing and postage', cents: post },
  ].filter(({ cents }) => cents > 0)
}
