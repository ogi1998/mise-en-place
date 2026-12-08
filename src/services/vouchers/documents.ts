import { getPayee, type BusinessDetails, type Payee } from '@/lib/payments/bank-transfer'
import { formatMoney } from '@/lib/i18n/languages'
import { menuPackages, type Glasses } from '@/lib/voucher-settings'
import type { Voucher } from '@/services/manager/vouchers/types'
import { voucherPayment } from '@/services/manager/vouchers/payment'

/**
 * The papers of a voucher (#71): the pro-forma (predračun) from the order on, the receipt (račun) and the voucher itself (bon,
 * see card.ts) once it is paid. Pro-forma and receipt are always in Slovenian. Each PDF is made once and stored (document-files.ts): what was issued never changes.
 */
export const DOCUMENTS = ['bon', 'predracun', 'racun'] as const
export type DocumentKind = (typeof DOCUMENTS)[number]
export type InvoiceKind = Exclude<DocumentKind, 'bon'>

/** open: to be paid · closed: paid, the receipt replaces it · paid: it is the receipt itself · later: not before the payment · ready: the voucher */
export type DocumentState = 'open' | 'closed' | 'paid' | 'later' | 'ready'
export type DocumentList = Partial<Record<DocumentKind, DocumentState>>

export type Seller = BusinessDetails & { name: string; phone: string | null; email: string | null; vat_id: string | null }

export type DocumentVoucher = Pick<
  Voucher,
  | 'type' | 'amount' | 'courses' | 'guests' | 'wines' | 'wine_guests' | 'nights' | 'price_cents' | 'price_parts' | 'order_number' | 'voucher_number' | 'code' | 'status' | 'is_gift' | 'is_practice'
  | 'buyer_name' | 'buyer_email' | 'delivery_address' | 'created_at' | 'pay_until' | 'paid_on' | 'issued_at' | 'seller' | 'receipt' | 'lines'
>

export const DOCUMENT_COLUMNS =
  'type, amount, courses, guests, wines, wine_guests, nights, price_cents, price_parts, order_number, voucher_number, code, status, is_gift, is_practice, buyer_name, buyer_email, delivery_address, created_at, pay_until, paid_on, issued_at, seller, receipt, lines'

/** What a route needs to open any of the papers. */
export const STORED_COLUMNS = `id, restaurant_id, ${DOCUMENT_COLUMNS}, language, hotel_addon, delivery_type, recipient_name, dedication, expires_at, restaurants(slug)` as const

type State = Pick<DocumentVoucher, 'status' | 'is_gift' | 'price_cents' | 'order_number' | 'seller' | 'receipt'>

/** Which papers there are now. A gift has only the voucher, a cancelled one nothing, and a redeemed one can't be printed again. */
export function voucherDocuments(voucher: State): DocumentList {
  const { status, seller, receipt } = voucher
  const hasSeller = !!(receipt?.seller ?? seller)
  return {
    ...(hasSeller && status === 'awaiting_payment' && { bon: 'later' as const }),
    ...(hasSeller && (status === 'paid' || status === 'gift') && { bon: 'ready' as const }),
    ...invoices(voucher),
  }
}

/** None for gifts, cancelled orders and vouchers without a price. */
function invoices({ status, is_gift, price_cents, order_number, seller, receipt }: State): Partial<Record<InvoiceKind, Exclude<DocumentState, 'ready'>>> {
  if (status === 'void' || is_gift || !price_cents) return {}
  const hasProforma = !!order_number && !!getPayee(seller)
  if (status === 'awaiting_payment') return hasProforma ? { predracun: 'open', racun: 'later' } : {}
  // Issued already paid: there was never a pro-forma, so there is a receipt whatever the setting says.
  if (receipt?.title === 'predracun' && hasProforma) return { predracun: 'paid' }
  return { ...(hasProforma && { predracun: 'closed' as const }), ...(receipt && { racun: 'paid' as const }) }
}

/** `vat` null: no VAT at the sale. Prices include VAT. Saved with the order, so new rules never change an old one. */
export type Line = { text: string; count: number; unit: number; cents: number; vat: number | null }

type Sold = Pick<Voucher, 'type' | 'amount' | 'courses' | 'guests' | 'wines' | 'wine_guests' | 'nights' | 'price_cents' | 'price_parts'>

const line = (text: string, count: number, unit: number, vat: number | null): Line => ({ text, count, unit, cents: count * unit, vat })

/**
 * What was sold, as the client's handoff wants it (8 Dec 2026): menus per person with the wine included, nights as quantity.
 * Menu, room and their postage 9.5 %. A value voucher can buy things with different VAT, so it has none at the sale (VAT is
 * due when it is redeemed); its postage has 22 %.
 */
export function documentLines({ type, amount, courses, guests, wines, wine_guests, nights, price_cents, price_parts }: Sold): Line[] {
  const value = (cents: number) => line(`Darilni bon v vrednosti ${formatMoney(cents / 100, 'sl')}`, 1, cents, null)
  // Added by staff or from before #70: only the total is known.
  if (!price_parts) {
    const cents = price_cents ?? Math.round((amount ?? 0) * 100)
    return !cents ? [] : type === 'value' ? [value(cents)] : [line('Darilni bon', 1, cents, 9.5)]
  }
  const { menu = 0, wine = 0, stay = 0, post = 0 } = price_parts
  const people = guests || 1
  const packages = menu ? menuPackages({ guests: people, glasses: (wines ?? 0) as Glasses | 0, wine_guests: wine_guests ?? 0 }, menu / people, wine_guests ? wine / wine_guests : 0) : []
  return [
    ...(price_parts.value ? [value(price_parts.value)] : []),
    ...packages.map(({ glasses, count, unit }) => line(`Degustacijski meni ${courses} hodov${glasses ? ` s ${glasses} kozarci vina` : ''}`, count, unit, 9.5)),
    ...(stay ? [line('Nočitev z zajtrkom', nights || 1, stay / (nights || 1), 9.5)] : []),
    ...(post ? [line('Tisk in poštnina', 1, post, type === 'value' ? 22 : 9.5)] : []),
  ]
}

/** One row per VAT rate, the highest first; `vat` is taken out of the price. What has no VAT comes last. */
export function vatRows(lines: Line[]): { rate: number | null; gross: number; net: number; vat: number }[] {
  return [...new Set(lines.map(({ vat }) => vat))].sort((a, b) => (b ?? -1) - (a ?? -1)).map((rate) => {
    const gross = lines.filter((item) => item.vat === rate).reduce((sum, { cents }) => sum + cents, 0)
    const net = Math.round(gross / (1 + (rate ?? 0) / 100))
    return { rate, gross, net, vat: gross - net }
  })
}

/** Everything one paper shows. */
export type VoucherDocument = {
  title: 'PREDRAČUN' | 'RAČUN'
  number: string
  state: Exclude<DocumentState, 'later' | 'ready'>
  seller: Seller
  buyer: { name: string; email: string; address: string[] }
  /** 'YYYY-MM-DD' or an instant */
  issuedOn: string
  /** Only while it is open: the day it was issued (client) */
  payUntil: string | null
  paidOn: string | null
  orderNumber: string | null
  voucherNumber: string | null
  lines: Line[]
  total: number
  hasStay: boolean
  payment: { payee: Payee; details: ReturnType<typeof voucherPayment>; payerName: string } | null
  isSample: boolean
}

/** null: there is no such paper (yet). */
export function voucherDocument(kind: InvoiceKind, voucher: DocumentVoucher): VoucherDocument | null {
  const state = invoices(voucher)[kind]
  const seller = kind === 'racun' ? voucher.receipt?.seller : voucher.seller
  if (!state || state === 'later' || !seller) return null
  const payee = getPayee(seller)
  const { street, postal_code, city } = voucher.delivery_address ?? {}
  return {
    title: kind === 'racun' ? 'RAČUN' : 'PREDRAČUN',
    number: (kind === 'racun' ? voucher.voucher_number : voucher.order_number) ?? voucher.code,
    state,
    seller,
    buyer: { name: voucher.buyer_name, email: voucher.buyer_email, address: [street, [postal_code, city].filter(Boolean).join(' ')].filter((line) => !!line) as string[] },
    issuedOn: kind === 'racun' ? voucher.issued_at ?? voucher.paid_on ?? voucher.created_at : voucher.created_at,
    payUntil: state === 'open' ? voucherPayment(voucher).dueDate : null,
    paidOn: state === 'open' ? null : voucher.paid_on,
    orderNumber: voucher.order_number,
    voucherNumber: voucher.voucher_number,
    lines: voucher.lines ?? documentLines(voucher),
    total: voucher.price_cents!,
    hasStay: !!voucher.nights,
    payment: state === 'open' && payee ? { payee, details: voucherPayment(voucher), payerName: voucher.buyer_name } : null,
    isSample: voucher.is_practice,
  }
}

/** 'RACUN-DM-2026-36.pdf' */
export const documentFileName = (kind: DocumentKind, { number }: Pick<VoucherDocument, 'number'>) => `${kind.toUpperCase()}-${number.replace(/[^A-Z0-9-]/gi, '')}.pdf`
