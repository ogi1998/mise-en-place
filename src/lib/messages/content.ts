import { formatDate, formatTime } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LANGUAGE_NAMES, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS, voucherItem } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'
import { formatReference } from '@/lib/payments/upn-qr'
import { isName } from '@/schemas/guest/fields'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import type { Voucher } from '@/services/manager/vouchers/types'
import type { EmailContent, Row } from './layout'

/**
 * What each message says.
 *
 * Guest messages never repeat text a visitor typed, except a first name that passes the name rule. Otherwise anyone
 * could use our emails to send their own text to strangers. Notes, allergies, names of others and dedications go
 * only into the owner's notice, which is always in Slovenian.
 */

export type BookingMessageData = {
  number: string | number
  /** 'YYYY-MM-DD' */
  date: string
  startTime: string
  partySize: number
  area: string | null
  firstName: string | null
  lastName: string | null
  email: string | null
  phone: string | null
  notes: string | null
  allergens: string[]
  language: Language
}

const LONG_DATE = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } as const

/** First name for the greeting, or null. Takes a first name or a full name; titles and initials are skipped. */
export function greetingName(name: string | null): string | null {
  const first = name?.trim().split(/\s+/)[0] ?? ''
  return isName(first) && !first.includes('.') ? first : null
}

/** Leaves out rows without a value. */
function rows(...list: [label: string, value: string | number | null | undefined][]): Row[] {
  return list.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => ({ label, value: String(value) }))
}

// ─── To guests ───────────────────────────────────────────────────────────────

/** Right after an online booking. Nothing is confirmed yet, so this doesn't say so. */
export function bookingReceived(booking: BookingMessageData, restaurantName: string): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t.booking_subject(restaurantName),
    title: t.booking_title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_intro,
    rows: rows(
      [t.date, formatDate(booking.date, LOCALES[booking.language], LONG_DATE)],
      [t.time, formatTime(booking.startTime)],
      [t.guests, booking.partySize],
      [t.reference, `#${booking.number}`],
    ),
    note: t.booking_not_confirmed,
  }
}

/** Right after a voucher order, with the payment details. `payee` null = bank transfer is not set up. */
export function voucherOrdered(voucher: Voucher, payee: Payee | null, currency: string, restaurantName: string): EmailContent {
  const { language } = voucher
  const t = EMAIL_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const payment = voucherPayment(voucher, currency)

  return {
    subject: t.order_subject(restaurantName),
    title: t.order_title,
    greeting: t.hello(greetingName(voucher.buyer_name)),
    intro: t.order_intro,
    highlight: { label: t.voucher_number, value: voucher.code },
    rows: rows([t.order_item, voucherItem(voucher, currency, language)], [t.order_delivery, v.deliveries[voucher.delivery_type].label]),
    block: payee
      ? {
          title: t.bank_title,
          rows: rows(
            [v.bank_amount, payment.amountCents === null ? v.bank_no_amount : formatMoney(payment.amountCents / 100, 'EUR', language)],
            [v.bank_payee, `${payee.name}\n${payee.street}, ${payee.postalCity}`],
            ['IBAN', formatIban(payee.iban)],
            [v.bank_reference, formatReference(payment.reference)],
            [v.bank_purpose, payment.purpose],
            [v.bank_due, formatDate(payment.dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
          ),
          note: t.bank_after,
        }
      : undefined,
    note: payee ? t.questions : t.bank_later,
  }
}

/** After staff record the payment. Goes away with #71, when the voucher appears on the order link instead. */
export function voucherReady(voucher: Voucher, currency: string, restaurantName: string): EmailContent {
  const { language } = voucher
  const t = EMAIL_TEXTS[language]
  const kind = { digital: 'ready', print: 'print', physical: 'post' }[voucher.delivery_type] as 'ready' | 'print' | 'post'

  return {
    subject: t[`${kind}_subject`](restaurantName),
    title: t.voucher,
    greeting: t.hello(greetingName(voucher.buyer_name)),
    intro: t[`${kind}_body`],
    highlight: { label: t.voucher_number, value: voucher.code },
    rows: rows(
      [t.order_item, voucherItem(voucher, currency, language)],
      [t.valid_until, voucher.expires_at && formatDate(voucher.expires_at, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
    ),
    note: kind === 'print' ? t.print_how : t.welcome,
  }
}

// ─── To the restaurant, always in Slovenian ──────────────────────────────────

const sl = BOOKING_TEXTS.sl

/** Link into the staff app; Vercel sets the address. Left out on a developer's computer. */
function appLink(path: string, label: string) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return host ? { label, url: `https://${host}${path}` } : undefined
}

/** Under the owner's notice when the guest's own email failed or was held back. */
const NOT_INFORMED = 'Pozor: e-poštnega sporočila gostu nismo mogli poslati. Obvestite ga sami.'

export function ownerNewBooking(booking: BookingMessageData, guestInformed: boolean): EmailContent {
  const name = [booking.firstName, booking.lastName].filter(Boolean).join(' ')
  const day = formatDate(booking.date, 'sl-SI', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = formatTime(booking.startTime)
  const party = `${booking.partySize} ${sl.guests(booking.partySize)}`

  return {
    subject: `Nova rezervacija: ${day} ob ${time}, ${party}`,
    title: 'Nova rezervacija s spletne strani',
    intro: 'Gost čaka na vaš odgovor. Termin še ni potrjen.',
    rows: rows(
      ['Datum', formatDate(booking.date, 'sl-SI', LONG_DATE)],
      ['Ura', time],
      ['Število gostov', booking.partySize],
      ['Prostor', booking.area],
      ['Ime', name],
      ['Telefon', booking.phone],
      ['E-pošta', booking.email],
      ['Jezik gosta', LANGUAGE_NAMES[booking.language]],
      ['Alergije in prehrana', booking.allergens.map((a) => sl.allergen_labels[a] ?? sl.dietary_labels[a] ?? a).join(', ')],
      ['Želje', booking.notes],
      ['Referenca', `#${booking.number}`],
    ),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/timetable?date=${booking.date}`, 'Odpri v aplikaciji'),
  }
}

function ownerVoucherRows(voucher: Voucher, currency: string): Row[] {
  const address = voucher.delivery_address
  return rows(
    ['Številka', voucher.code],
    ['Bon', voucherItem(voucher, currency, 'sl')],
    ['Dostava', VOUCHER_TEXTS.sl.deliveries[voucher.delivery_type].label],
    ['Naslov', address && [address.street, [address.postal_code, address.city].filter(Boolean).join(' '), address.country].filter(Boolean).join(', ')],
    ['Kupec', voucher.buyer_name],
    ['E-pošta', voucher.buyer_email],
    ['Telefon', voucher.buyer_phone],
    ['Jezik kupca', LANGUAGE_NAMES[voucher.language]],
    ['Prejemnik', voucher.recipient_name],
    ['Posvetilo', voucher.dedication],
  )
}

export function ownerVoucherOrdered(voucher: Voucher, payee: Payee | null, currency: string, guestInformed: boolean): EmailContent {
  return {
    subject: `Novo naročilo darilnega bona ${voucher.code}`,
    title: 'Novo naročilo darilnega bona',
    intro: payee
      ? 'Ko prejmete plačilo, ga potrdite v aplikaciji.'
      : 'Kupec NI prejel podatkov za nakazilo, ker podatki o podjetju ali IBAN niso popolni. Pošljite mu jih sami in jih dopolnite v nastavitvah.',
    rows: ownerVoucherRows(voucher, currency),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink('/vouchers', 'Odpri v aplikaciji'),
  }
}

export function ownerVoucherPaid(voucher: Voucher, currency: string, guestInformed: boolean): EmailContent {
  return {
    subject: `Darilni bon ${voucher.code} je plačan`,
    title: 'Darilni bon je plačan',
    intro: voucher.delivery_type === 'physical' ? 'Bon je veljaven. Pošljite ga po pošti na spodnji naslov.' : 'Bon je veljaven.',
    rows: [
      ...ownerVoucherRows(voucher, currency),
      ...rows(['Velja do', voucher.expires_at && formatDate(voucher.expires_at, 'sl-SI', { day: 'numeric', month: 'long', year: 'numeric' })]),
    ],
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink('/vouchers', 'Odpri v aplikaciji'),
  }
}
