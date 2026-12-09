import { formatDate, formatTime } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LANGUAGE_NAMES, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS, voucherItem } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import { packagePayment } from '@/lib/packages'
import { formatIban } from '@/lib/payments/iban'
import { formatReference } from '@/lib/payments/upn-qr'
import { isName } from '@/schemas/guest/fields'
import { bookingPath } from '@/services/guest/table/booking-view'
import { voucherPath } from '@/services/guest/vouchers/ticket'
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
  number: string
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
  /** Packages the guest added; the names are written by staff. `name` is Slovenian, the fallback. */
  package: { name: string; names: Partial<Record<Language, string>>; count: number; cents: number; isPaid: boolean; due: string | null } | null
  /** For the private link. */
  token: string
  /** Where guests book another table; null when that is switched off. */
  bookAgainPath: string | null
}

export const LONG_DATE = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } as const

/** First name for the greeting, or null. Takes a first name or a full name; titles and initials are skipped. */
export function greetingName(name: string | null): string | null {
  const first = name?.trim().split(/\s+/)[0] ?? ''
  return isName(first) && !first.includes('.') ? first : null
}

/** Leaves out rows without a value. */
export function rows(...list: [label: string, value: string | number | null | undefined][]): Row[] {
  return list.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => ({ label, value: String(value) }))
}

// ─── To guests ───────────────────────────────────────────────────────────────

function bookingRows(booking: BookingMessageData): Row[] {
  const t = EMAIL_TEXTS[booking.language]
  return rows(
    [t.date, formatDate(booking.date, LOCALES[booking.language], LONG_DATE)],
    [t.time, formatTime(booking.startTime)],
    [t.guests, booking.partySize],
    [t.package, packageItem(booking, booking.language)],
    [t.package_price, booking.package && `${formatMoney(booking.package.cents / 100, booking.language)}${booking.package.isPaid ? ` (${t.package_paid})` : ''}`],
    [t.reference, booking.number],
  )
}

/** '2 × Za pare' */
const packageItem = ({ package: ordered }: BookingMessageData, language: Language) => ordered && `${ordered.count} × ${ordered.names[language] || ordered.name}`

/** Right after an online booking. Nothing is confirmed yet, so this doesn't say so. */
export function bookingReceived(booking: BookingMessageData, restaurantName: string): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t.booking_subject(restaurantName),
    title: t.booking_title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_intro,
    rows: bookingRows(booking),
    note: [t.booking_not_confirmed, booking.package && t.booking_package_next, t.booking_hold].filter(Boolean).join(' '),
    link: appLink(`${bookingPath(booking.token)}?lang=${booking.language}`, t.booking_open),
  }
}

/** Staff confirmed a request, or added a booking with the confirmation on. */
export function bookingConfirmed(booking: BookingMessageData, restaurantName: string): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t.booking_confirmed.subject(restaurantName),
    title: t.booking_confirmed.title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_confirmed.intro,
    rows: bookingRows(booking),
    note: t.booking_hold,
    link: appLink(`${bookingPath(booking.token)}?lang=${booking.language}`, t.booking_open),
  }
}

/** Staff accepted a booking with a package. `payee` null = the bank details were removed in the meantime. */
export function bookingPayment(booking: BookingMessageData, payee: Payee | null, restaurantName: string): EmailContent {
  const { language } = booking
  const t = EMAIL_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const payment = packagePayment({ number: booking.number, cents: booking.package?.cents ?? 0, due: booking.package?.due ?? null })
  const link = appLink(`${bookingPath(booking.token)}?lang=${language}`, t.booking_open)
  return {
    subject: t.booking_payment.subject(restaurantName),
    title: t.booking_payment.title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_payment.intro,
    rows: bookingRows(booking),
    block: payee
      ? {
          title: t.bank_title,
          rows: rows(
            [v.bank_amount, formatMoney(payment.amountCents / 100, language)],
            [v.bank_payee, `${payee.name}\n${payee.street}, ${payee.postalCity}`],
            ['IBAN', formatIban(payee.iban)],
            [v.bank_reference, formatReference(payment.reference)],
            [v.bank_purpose, payment.purpose],
            [v.bank_due, payment.dueDate && formatDate(payment.dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
          ),
          note: t.booking_pay_in_time,
        }
      : undefined,
    note: !payee ? t.bank_later : link ? `${t.booking_link_pay} ${t.questions}` : t.questions,
    link,
  }
}

/** The payment for the package didn't arrive in time. */
export function bookingUnpaid(booking: BookingMessageData, restaurantName: string): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t.booking_unpaid.subject(restaurantName),
    title: t.booking_unpaid.title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_unpaid.intro,
    rows: bookingRows(booking),
    note: t.booking_unpaid_note,
    link: booking.bookAgainPath ? appLink(`${booking.bookAgainPath}?lang=${booking.language}`, t.booking_again) : undefined,
  }
}

/** Staff moved it to another time or day. `before`: the old start. A request stays one: moving it confirms nothing. */
export function bookingMoved(booking: BookingMessageData, restaurantName: string, { before, isRequest, message }: { before: string; isRequest: boolean; message: string | null }): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t.booking_moved.subject(restaurantName),
    title: t.booking_moved.title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t.booking_moved.intro,
    rows: [...bookingRows(booking), ...rows([t.booking_before, `${formatDate(before, LOCALES[booking.language], LONG_DATE)}, ${formatTime(before)}`], [t.booking_message, message])],
    note: [isRequest && t.booking_not_confirmed, t.booking_moved_note].filter(Boolean).join(' '),
    link: appLink(`${bookingPath(booking.token)}?lang=${booking.language}`, t.booking_open),
  }
}

/** Staff declined a request or cancelled a booking. `message` was written by staff, so it may be in the email. */
export function bookingOff(kind: 'booking_declined' | 'booking_cancelled', booking: BookingMessageData, restaurantName: string, message: string | null = null): EmailContent {
  const t = EMAIL_TEXTS[booking.language]
  return {
    subject: t[kind].subject(restaurantName),
    title: t[kind].title,
    greeting: t.hello(greetingName(booking.firstName)),
    intro: t[kind].intro,
    rows: [...bookingRows(booking), ...rows([t.booking_message, message])],
    note: booking.package?.isPaid ? `${t.event.refund} ${t.booking_other}` : t.booking_other,
    link: booking.bookAgainPath ? appLink(`${booking.bookAgainPath}?lang=${booking.language}`, t.booking_again) : undefined,
  }
}

/** With the token of the private link. */
export type VoucherMessageData = Voucher & { access_token: string }

const voucherLink = ({ access_token, language }: VoucherMessageData) => appLink(`${voucherPath(access_token)}?lang=${language}`, EMAIL_TEXTS[language].voucher_open)

/** Everything made in practice mode says so, first thing. */
function asSample(voucher: Voucher, language: Language, content: EmailContent): EmailContent {
  if (!voucher.is_practice) return content
  const t = EMAIL_TEXTS[language]
  return { ...content, subject: `${t.sample}: ${content.subject}`, title: `${t.sample}: ${content.title}`, intro: `${t.sample_note} ${content.intro}` }
}

/** Right after a voucher order, with the payment details. `payee` null = bank transfer is not set up. */
export function voucherOrdered(voucher: VoucherMessageData, payee: Payee | null, restaurantName: string): EmailContent {
  const { language } = voucher
  const t = EMAIL_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const payment = voucherPayment(voucher)

  return asSample(voucher, language, {
    subject: t.order_subject(restaurantName),
    title: t.order_title,
    greeting: t.hello(greetingName(voucher.buyer_name)),
    intro: t.order_intro,
    highlight: { label: t.order_number, value: voucher.order_number ?? voucher.code },
    rows: rows([t.order_item, voucherItem(voucher, language)], [t.order_delivery, v.deliveries[voucher.delivery_type]], [t.validity, t.validity_unpaid]),
    block: payee
      ? {
          title: t.bank_title,
          rows: rows(
            [v.bank_amount, payment.amountCents === null ? v.bank_no_amount : formatMoney(payment.amountCents / 100, language)],
            [v.bank_payee, `${payee.name}\n${payee.street}, ${payee.postalCity}`],
            ['IBAN', formatIban(payee.iban)],
            [v.bank_reference, formatReference(payment.reference)],
            [v.bank_purpose, payment.purpose],
            [v.bank_due, formatDate(payment.dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
          ),
          note: t.bank_after,
        }
      : undefined,
    note: [voucher.nights && v.tourist_tax, payee ? t.questions : t.bank_later].filter(Boolean).join(' '),
    link: voucherLink(voucher),
  })
}

/** After staff record the payment. The voucher and the receipt are on the private link, not attached. */
export function voucherReady(voucher: VoucherMessageData, restaurantName: string): EmailContent {
  const { language } = voucher
  const t = EMAIL_TEXTS[language]
  const kind = ({ digital: 'ready', print: 'print', physical: 'post', pickup: 'pickup' } as const)[voucher.delivery_type]

  return asSample(voucher, language, {
    subject: t[`${kind}_subject`](restaurantName),
    title: t.voucher,
    greeting: t.hello(greetingName(voucher.buyer_name)),
    intro: t[`${kind}_body`],
    highlight: { label: t.voucher_number, value: voucher.code },
    rows: rows(
      [t.order_item, voucherItem(voucher, language)],
      [t.valid_until, voucher.expires_at && formatDate(voucher.expires_at, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
    ),
    note: [voucher.nights && VOUCHER_TEXTS[language].tourist_tax, t.welcome].filter(Boolean).join(' '),
    link: voucherLink(voucher),
  })
}

/** Nobody paid, so the order was cancelled by itself. */
export function voucherUnpaid(voucher: VoucherMessageData, restaurantName: string): EmailContent {
  const { language } = voucher
  const t = EMAIL_TEXTS[language]
  return asSample(voucher, language, {
    subject: t.voucher_unpaid.subject(restaurantName),
    title: t.voucher_unpaid.title,
    greeting: t.hello(greetingName(voucher.buyer_name)),
    intro: t.voucher_unpaid.intro,
    highlight: { label: t.order_number, value: voucher.order_number ?? voucher.code },
    rows: rows([t.order_item, voucherItem(voucher, language)]),
    note: t.booking_unpaid_note,
    link: voucherLink(voucher),
  })
}

// ─── To the restaurant, always in Slovenian ──────────────────────────────────

const sl = BOOKING_TEXTS.sl

/** A button to one of our pages; Vercel sets the address. Left out on a developer's computer. */
export function appLink(path: string, label: string) {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
  return host ? { label, url: `https://${host}${path}` } : undefined
}

/** Under the owner's notice when the guest's own email failed or was held back. */
export const NOT_INFORMED = 'Pozor: e-poštnega sporočila gostu nismo mogli poslati. Obvestite ga sami.'

export function ownerNewBooking(booking: BookingMessageData, guestInformed: boolean): EmailContent {
  const name = [booking.firstName, booking.lastName].filter(Boolean).join(' ')
  const day = formatDate(booking.date, 'sl-SI', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = formatTime(booking.startTime)
  const party = `${booking.partySize} ${sl.guests(booking.partySize)}`

  return {
    subject: `Nova rezervacija: ${day} ob ${time}, ${party}`,
    title: 'Nova rezervacija s spletne strani',
    intro: booking.package
      ? 'Gost čaka na vaš odgovor. Ko rezervacijo sprejmete, mu pošljemo podatke za plačilo paketa.'
      : 'Gost čaka na vaš odgovor. Termin še ni potrjen.',
    rows: rows(
      ['Datum', formatDate(booking.date, 'sl-SI', LONG_DATE)],
      ['Ura', time],
      ['Število gostov', booking.partySize],
      ['Prostor', booking.area],
      ...ownerPackageRows(booking),
      ['Ime', name],
      ['Telefon', booking.phone],
      ['E-pošta', booking.email],
      ['Jezik gosta', LANGUAGE_NAMES[booking.language]],
      ['Alergije in prehrana', booking.allergens.map((a) => sl.allergen_labels[a] ?? sl.dietary_labels[a] ?? a).join(', ')],
      ['Želje', booking.notes],
      ['Referenca', booking.number],
    ),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/timetable?date=${booking.date}`, 'Odpri v aplikaciji'),
  }
}

const ownerPackageRows = (booking: BookingMessageData): [string, string | null][] => [
  ['Paket', packageItem(booking, 'sl')],
  ['Cena paketa', booking.package && formatMoney(booking.package.cents / 100, 'sl')],
]

/** A booking is off without staff: the guest cancelled with their private link, or didn't pay for the package. */
export function ownerBookingOff(reason: 'cancelled' | 'unpaid', booking: BookingMessageData, guestInformed = true): EmailContent {
  const day = formatDate(booking.date, 'sl-SI', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = formatTime(booking.startTime)
  const party = `${booking.partySize} ${sl.guests(booking.partySize)}`

  return {
    subject: `${reason === 'unpaid' ? 'Paket ni plačan, rezervacija je sproščena' : 'Gost je odpovedal rezervacijo'}: ${day} ob ${time}, ${party}`,
    title: reason === 'unpaid' ? 'Paket ni plačan, rezervacija je sproščena' : 'Gost je odpovedal rezervacijo',
    intro: reason === 'unpaid' ? 'Plačila niste potrdili pravočasno, zato so miza in paketi spet prosti. Če je denar prispel, odpoved v aplikaciji razveljavite in rezervacijo označite kot plačano.'
      : booking.package?.isPaid ? 'Mesta so spet prosta. Paket je že plačan, zato se z gostom dogovorite za vračilo.'
      : 'Mesta so spet prosta. Storiti vam ni treba ničesar.',
    rows: rows(
      ['Datum', formatDate(booking.date, 'sl-SI', LONG_DATE)],
      ['Ura', time],
      ['Število gostov', booking.partySize],
      ...ownerPackageRows(booking),
      ['Ime', [booking.firstName, booking.lastName].filter(Boolean).join(' ')],
      ['Telefon', booking.phone],
      ['E-pošta', booking.email],
      ['Referenca', booking.number],
    ),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/timetable?date=${booking.date}`, 'Odpri v aplikaciji'),
  }
}

function ownerVoucherRows(voucher: Voucher): Row[] {
  const address = voucher.delivery_address
  return rows(
    ['Številka naročila', voucher.order_number],
    ['Številka bona', voucher.voucher_number],
    ['Bon', voucherItem(voucher, 'sl')],
    ['Za plačilo', voucher.price_cents && formatMoney(voucher.price_cents / 100, 'sl')],
    ['Dostava', VOUCHER_TEXTS.sl.deliveries[voucher.delivery_type]],
    ['Naslov', address && [address.street, [address.postal_code, address.city].filter(Boolean).join(' '), address.country].filter(Boolean).join(', ')],
    ['Kupec', voucher.buyer_name],
    ['E-pošta', voucher.buyer_email],
    ['Telefon', voucher.buyer_phone],
    ['Jezik kupca', LANGUAGE_NAMES[voucher.language]],
    ['Prejemnik', voucher.recipient_name],
    ['Posvetilo', voucher.dedication],
  )
}

export function ownerVoucherOrdered(voucher: Voucher, payee: Payee | null, guestInformed: boolean): EmailContent {
  return asSample(voucher, 'sl', {
    subject: `Novo naročilo darilnega bona ${voucher.code}`,
    title: 'Novo naročilo darilnega bona',
    intro: payee
      ? 'Ko prejmete plačilo, ga potrdite v aplikaciji. Bon takrat dobi svojo številko.'
      : 'Kupec NI prejel podatkov za nakazilo, ker podatki o podjetju ali IBAN niso popolni. Pošljite mu jih sami in jih dopolnite v nastavitvah.',
    rows: ownerVoucherRows(voucher),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/vouchers?open=${voucher.id}`, 'Odpri v aplikaciji'),
  })
}

export function ownerVoucherUnpaid(voucher: Voucher, guestInformed: boolean): EmailContent {
  return asSample(voucher, 'sl', {
    subject: `Naročilo ${voucher.code} ni bilo plačano`,
    title: 'Naročilo bona je preklicano',
    intro: 'Plačila nismo prejeli pravočasno, zato se je naročilo samo preklicalo. Če plačilo še prispe, ga vrnite ali izdajte nov bon.',
    rows: ownerVoucherRows(voucher),
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/vouchers?open=${voucher.id}`, 'Odpri v aplikaciji'),
  })
}

export function ownerVoucherPaid(voucher: Voucher, guestInformed: boolean): EmailContent {
  return asSample(voucher, 'sl', {
    subject: `Darilni bon ${voucher.code} je plačan`,
    title: 'Darilni bon je plačan',
    intro: voucher.delivery_type === 'physical' ? 'Bon je veljaven. Pošljite ga po pošti na spodnji naslov.' : 'Bon je veljaven.',
    rows: [
      ...ownerVoucherRows(voucher),
      ...rows(['Velja do', voucher.expires_at && formatDate(voucher.expires_at, 'sl-SI', { day: 'numeric', month: 'long', year: 'numeric' })]),
    ],
    note: guestInformed ? undefined : NOT_INFORMED,
    link: appLink(`/vouchers?open=${voucher.id}`, 'Odpri v aplikaciji'),
  })
}
