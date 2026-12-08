import { z } from 'zod'
import { addMonths, dayEnd } from '@/lib/dates'
import { VOUCHER_CARD_TEXTS } from '@/lib/i18n/voucher-card'
import { formatMoney } from '@/lib/i18n/languages'
import { isOfferedValue, possibleGlasses, refusedPart, STAY_GUESTS, voucherOffer, voucherPrice, type VoucherOffer, type VoucherOrder, type VoucherSettings } from '@/lib/voucher-settings'
import { voucherDraftSchema, type VoucherDraft } from '@/schemas/manager/voucher-draft'
import { voucherCard, type VoucherCard } from '@/services/vouchers/card'
import { documentLines, type Seller } from '@/services/vouchers/documents'
import type { Voucher } from './types'

export type SavedDraft = { id: string; draft: VoucherDraft; updated_at: string }

/** Buyer of a gift: the column can't be empty, and search shows it. */
export const FROM_THE_HOUSE = 'Gift from the house'

/** Staff sell everything, also what is switched off for the website. The prices and limits are the same. */
export const staffOffer = (settings: VoucherSettings): VoucherOffer => ({
  ...voucherOffer(settings),
  offer_menu: true, offer_wine: true, offer_stay: true, offer_value: true, offer_post: true, offer_pickup: true,
  pairings: { 5: possibleGlasses(5), 7: possibleGlasses(7), 9: possibleGlasses(9) },
})

export const emptyDraft = (offer: VoucherOffer, today: string): VoucherDraft => ({
  is_gift: false, kind: 'menu', courses: 7, guests: 2, glasses: 0, wine_guests: 2, nights: 0, value_cents: offer.value_min_cents, delivery: 'digital', language: 'sl', lines: null,
  name: '', email: '', phone: '', street: '', postal_code: '', city: '', gift_for: '', note: '', is_paid: false, paid_on: today, mail_buyer: true, mail_owner: false,
})

/** What was saved, also when a later version of the app knows more fields. */
export function readDraft(saved: unknown, offer: VoucherOffer, today: string): VoucherDraft {
  const empty = emptyDraft(offer, today)
  const parsed = voucherDraftSchema.safeParse({ ...empty, ...(saved as object) })
  return parsed.success ? parsed.data : empty
}

/** One change, and what follows from it: choices that no longer fit are put right. */
export function changeDraft(draft: VoucherDraft, change: Partial<VoucherDraft>): VoucherDraft {
  const next = { ...draft, ...change }
  // The room is for two.
  if (next.nights > 0) next.guests = STAY_GUESTS
  if (next.glasses && !possibleGlasses(next.courses).includes(next.glasses)) next.glasses = 0
  if (next.wine_guests > next.guests || (change.guests && draft.wine_guests === draft.guests)) next.wine_guests = next.guests
  // Nobody posts a gift from the house; it only matters how it is printed.
  if (next.is_gift && next.delivery === 'physical') next.delivery = 'pickup'
  return next
}

export const draftOrder = (draft: VoucherDraft): VoucherOrder =>
  draft.kind === 'value'
    ? { kind: 'value', value_cents: draft.value_cents, delivery: draft.delivery }
    : { kind: 'menu', courses: draft.courses, guests: draft.guests, glasses: draft.glasses, wine_guests: draft.glasses ? draft.wine_guests : 0, nights: draft.nights, delivery: draft.delivery }

/** What a draft still needs before it can be issued, ready to read: "This draft still needs: …". Used by the page and the server. */
export function missingParts(draft: VoucherDraft, offer: VoucherOffer, today: string): string[] {
  const missing: string[] = []
  if (draft.kind === 'value' && !isOfferedValue(offer, draft.value_cents)) {
    const money = (cents: number) => formatMoney(cents / 100, 'en').replace('.00', '')
    missing.push(`a value from ${money(offer.value_min_cents)} to ${money(offer.value_max_cents)}, in steps of ${money(offer.value_step_cents)}`)
  } else if (refusedPart(offer, draftOrder(draft))) missing.push('another choice of menu, wine or nights')
  if (draft.is_gift) return missing

  if (!draft.name.trim()) missing.push('the buyer’s name')
  const email = draft.email.trim()
  if (email ? !z.email().safeParse(email).success : draft.mail_buyer) missing.push(email ? 'a correct email' : 'an email, or no email to the buyer')
  if (draft.delivery === 'physical') {
    if (!draft.street.trim()) missing.push('the street')
    if (!draft.postal_code.trim()) missing.push('the postcode')
    if (!draft.city.trim()) missing.push('the town')
  }
  if (draft.is_paid && (!draft.paid_on || draft.paid_on > today)) missing.push('the day of the payment, today or earlier')
  return missing
}

/** The text as it is saved with the voucher; null when it is our own greeting. */
export function draftText({ lines, language }: Pick<VoucherDraft, 'lines' | 'language'>): string | null {
  const written = (lines ?? []).map((line) => line.trim())
  if (written.join('\n') === VOUCHER_CARD_TEXTS[language].greeting.join('\n')) return null
  return written.filter(Boolean).join('\n') || null
}

/** The columns to save. Gifts have no price, so there is no receipt. */
export function draftRow(draft: VoucherDraft, offer: VoucherOffer) {
  const { is_gift } = draft
  const menu = draft.kind === 'menu' ? draft : null
  const price = voucherPrice(offer, draftOrder(draft))
  const sold = {
    type: menu ? ('experience_menu' as const) : ('value' as const),
    amount: menu ? null : draft.value_cents / 100,
    courses: menu?.courses ?? null,
    guests: menu?.guests ?? null,
    nights: menu?.nights ?? null,
    wines: menu?.glasses || null,
    wine_guests: menu?.glasses ? menu.wine_guests : null,
    price_cents: is_gift ? null : price.total,
    price_parts: is_gift ? null : price.parts,
  }
  return {
    ...sold,
    lines: is_gift ? null : documentLines(sold),
    status: is_gift ? ('gift' as const) : draft.is_paid ? ('paid' as const) : ('awaiting_payment' as const),
    paid_on: !is_gift && draft.is_paid ? draft.paid_on : null,
    delivery_type: draft.delivery,
    delivery_address: !is_gift && draft.delivery === 'physical' ? { street: draft.street.trim(), postal_code: draft.postal_code.trim(), city: draft.city.trim() } : null,
    language: draft.language,
    dedication: draftText(draft),
    buyer_name: is_gift ? FROM_THE_HOUSE : draft.name.trim(),
    buyer_email: is_gift ? '' : draft.email.trim().toLowerCase(),
    buyer_phone: is_gift ? null : draft.phone.trim() || null,
    buyer_note: draft.note.trim() || null,
    recipient_name: draft.gift_for.trim() || null,
  }
}

/** The voucher as it would be printed now, marked as a draft. */
export function draftCard(draft: VoucherDraft, offer: VoucherOffer, seller: Seller, today: string): VoucherCard {
  const row = draftRow(draft, offer)
  const from = row.paid_on || today
  const voucher: Parameters<typeof voucherCard>[0] = {
    ...row, status: draft.is_gift ? 'gift' : 'paid', is_gift: draft.is_gift, is_practice: false, hotel_addon: false, order_number: null, voucher_number: 'OSNUTEK', code: 'OSNUTEK',
    created_at: today, issued_at: today, paid_on: from, pay_until: null, expires_at: dayEnd(addMonths(from, 6)).toISOString(), seller, receipt: null,
  }
  return { ...voucherCard(voucher)!, mark: 'OSNUTEK' }
}

/** What a draft says in the list, in the words of the other rows. */
export const draftSummary = (draft: VoucherDraft): Pick<Voucher, 'type' | 'courses' | 'guests' | 'wines' | 'wine_guests' | 'nights' | 'hotel_addon'> => ({
  type: draft.kind === 'menu' ? 'experience_menu' : 'value', courses: draft.courses, guests: draft.guests, wines: draft.glasses || null, wine_guests: draft.glasses ? draft.wine_guests : null, nights: draft.nights, hotel_addon: false,
})
