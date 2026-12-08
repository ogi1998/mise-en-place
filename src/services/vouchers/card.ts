import { dateOf, formatDate } from '@/lib/dates'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_CARD_TEXTS } from '@/lib/i18n/voucher-card'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Voucher } from '@/services/manager/vouchers/types'
import { voucherDocuments, type DocumentVoucher } from './documents'

export type CardVoucher = DocumentVoucher & Pick<Voucher, 'language' | 'hotel_addon' | 'delivery_type' | 'dedication' | 'expires_at'>

/** Everything the voucher itself says, in the buyer's language. It is a present: no price paid and no buyer on it. */
export type VoucherCard = {
  language: Language
  /** A4 to fold for email, or a square card to cut out, which staff print for post and pickup */
  format: 'letter' | 'card'
  name: string
  number: string
  /** Our greeting or the two lines staff wrote; without a title it is one longer text. Who it is for is never printed (#74). */
  greeting: { title: string | null; text: string }
  big: string[]
  wine: { lines: string[]; row: 0 | 2 } | null
  stay: string[] | null
  online: string
  arrival: string
  contact: string[]
  /** 'Koper, 8. 12. 2026' */
  issued: string
  small: string[]
  /** Across the page: this is no valid voucher */
  mark: 'VZOREC' | 'NEPLAČANO' | 'OSNUTEK' | null
}

/** One line, without emoji: the fonts have none. */
const printable = (text: string | null) => (text ?? '').replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}‍️]/gu, '').replace(/\s+/g, ' ').trim()

/** null: there is no voucher (yet). `isPreview`: for staff, also before the payment, with a mark across it. Never for guests. */
export function voucherCard(voucher: CardVoucher, isPreview = false): VoucherCard | null {
  const seller = voucher.receipt?.seller ?? voucher.seller
  const state = voucherDocuments(voucher).bon
  if (!seller || (state !== 'ready' && !(isPreview && state === 'later'))) return null
  const { language, type, guests, wines, wine_guests, nights } = voucher
  const t = VOUCHER_CARD_TEXTS[language]
  const { forPeople } = EVENT_TEXTS[language]
  const isMenu = type === 'experience_menu'
  const hasStay = isMenu && (!!nights || voucher.hotel_addon)
  // Numbers in Slovenian, as on the receipt: a month would have to be inflected.
  const day = (value: string) => formatDate(value, LOCALES[language], { day: 'numeric', month: language === 'sl' ? 'numeric' : 'long', year: 'numeric' })
  // Two lines are printed like our greeting (#74); other texts, from before, as one.
  const written = (voucher.dedication ?? '').split('\n').map(printable).filter(Boolean)
  const number = voucher.voucher_number ?? voucher.code

  return {
    language,
    format: voucher.delivery_type === 'physical' || voucher.delivery_type === 'pickup' ? 'card' : 'letter',
    name: seller.name,
    number,
    greeting: written.length === 0 ? { title: t.greeting[0], text: t.greeting[1] } : written.length === 2 && written[0].length <= 140 ? { title: written[0], text: written[1] } : { title: null, text: written.join(' ') },
    big: type === 'value' ? [...t.value, formatMoney(voucher.amount ?? 0, language).replace(/[.,]00(?=\D*$)/, '')] : isMenu ? t.menu(voucher.courses ?? 0) : t.other[type],
    wine: isMenu && wines ? { lines: t.wine(wines), row: t.wine_row } : null,
    stay: hasStay ? t.stay(nights).filter(Boolean) : null,
    online: t.online,
    arrival: t.arrival,
    contact: [seller.phone, seller.email, [seller.address, [seller.postal_code, seller.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter((line): line is string => !!line),
    issued: [seller.city, day(dateOf(voucher.issued_at ?? voucher.created_at))].filter(Boolean).join(', '),
    small: [
      t.no_cash,
      [
        isMenu && guests && `${t.valid} ${forPeople(guests)}.`,
        isMenu && wines && wine_guests && guests && wine_guests < guests && `${t.wine_only} ${forPeople(wine_guests)}.`,
        voucher.expires_at && `${VOUCHER_PAGE_TEXTS[language].valid_until}: ${day(dateOf(voucher.expires_at))}`,
      ].filter(Boolean).join(' '),
      hasStay && VOUCHER_TEXTS[language].tourist_tax,
      `${t.voucher} ${number}`,
    ].filter((line): line is string => !!line),
    mark: voucher.is_practice ? 'VZOREC' : state === 'later' ? 'NEPLAČANO' : null,
  }
}

/**
 * The largest size (in points) at which a text fits a box (in mm). Estimated for Barlow Condensed, on the safe side.
 * `em`: how wide a letter is on average, more for capitals.
 */
export function fittingSize(text: string, width: number, height: number, { max, min, em = 0.42 }: { max: number; min: number; em?: number }): number {
  const POINT = 25.4 / 72
  for (let size = max; size > min; size -= 0.5) {
    const perLine = Math.floor(width / (size * POINT * em))
    // Words move to the next line whole, so count a bit more than the letters.
    const lines = text.length <= perLine ? 1 : Math.ceil((text.length * 1.08) / perLine)
    if (lines * size * POINT * 1.2 <= height) return size
  }
  return min
}
