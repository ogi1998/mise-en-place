import { formatDate } from '@/lib/dates'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LANGUAGE_NAMES, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'
import { formatReference } from '@/lib/payments/upn-qr'
import { signupPayment } from '@/services/manager/events/payment'
import { appLink, greetingName, LONG_DATE, rows } from './content'
import type { EmailContent, Row } from './layout'

/**
 * What the messages about events say (#56). The same rule as in content.ts: guests never get back what a visitor typed,
 * except a first name that passes the name rule. The event's name and texts are written by staff.
 */
export type SignupMessageData = {
  reference: string
  name: string
  email: string | null
  phone: string | null
  note: string | null
  language: Language
  places: number
  amount_cents: number
  paid_at: string | null
  hold_expires_at: string | null
  /** 'HH:MM:SS'; without one the guest comes at the start. */
  arrival_time: string | null
  event: EventMessageData
}

export type EventMessageData = {
  id: string
  /** Slovenian, the fallback. */
  name: string
  names: Partial<Record<Language, string>>
  date: string | null
  time_start: string | null
}

const eventName = (event: EventMessageData, language: Language) => event.names[language] || event.name

function signupRows(signup: SignupMessageData): Row[] {
  const { language, event } = signup
  const t = EMAIL_TEXTS[language]
  return rows(
    [t.event.event, eventName(event, language)],
    [t.date, event.date && formatDate(event.date, LOCALES[language], LONG_DATE)],
    [t.time, (signup.arrival_time ?? event.time_start)?.slice(0, 5)],
    [t.event.places, signup.places],
    [t.reference, signup.reference],
  )
}

function guestMessage(signup: SignupMessageData, kind: 'held' | 'signed_up' | 'waiting' | 'cancelled' | 'too_late'): EmailContent {
  const t = EMAIL_TEXTS[signup.language]
  const text = t.event[kind]
  return {
    subject: text.subject(eventName(signup.event, signup.language)),
    title: text.title,
    greeting: t.hello(greetingName(signup.name)),
    intro: text.intro,
    rows: signupRows(signup),
    note: t.questions,
  }
}

// ─── To guests ───────────────────────────────────────────────────────────────

/** A place waits for the bank transfer. `payee` null = bank transfer is not set up. */
export function placeHeld(signup: SignupMessageData, payee: Payee | null): EmailContent {
  const { language } = signup
  const t = EMAIL_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const payment = signupPayment(signup)
  const message = guestMessage(signup, 'held')
  if (!payee) return { ...message, note: t.bank_later }

  return {
    ...message,
    block: {
      title: t.bank_title,
      rows: rows(
        [v.bank_amount, formatMoney(payment.amountCents / 100, language)],
        [v.bank_payee, `${payee.name}\n${payee.street}, ${payee.postalCity}`],
        ['IBAN', formatIban(payee.iban)],
        [v.bank_reference, formatReference(payment.reference)],
        [v.bank_purpose, payment.purpose],
        [v.bank_due, payment.dueDate && formatDate(payment.dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })],
      ),
      note: t.event.pay_in_time,
    },
  }
}

/** Confirmed, nothing to pay. */
export const signedUp = (signup: SignupMessageData): EmailContent => guestMessage(signup, 'signed_up')

/** First sent in #58, when guests can join the list themselves. */
export const onWaitingList = (signup: SignupMessageData): EmailContent => guestMessage(signup, 'waiting')

export function eventCancelled(signup: SignupMessageData): EmailContent {
  const { event } = EMAIL_TEXTS[signup.language]
  const money = signup.paid_at ? event.refund : signup.amount_cents > 0 ? event.do_not_pay : undefined
  return { ...guestMessage(signup, 'cancelled'), ...(money && { note: money }) }
}

export function paymentTooLate(signup: SignupMessageData): EmailContent {
  const message = guestMessage(signup, 'too_late')
  const amount = formatMoney(signup.amount_cents / 100, signup.language)
  return { ...message, rows: [...message.rows, { label: VOUCHER_TEXTS[signup.language].bank_amount, value: amount }] }
}

// ─── To the restaurant, always in Slovenian ──────────────────────────────────

const ownerEventRows = (event: EventMessageData): Row[] => rows(
  ['Dogodek', event.name],
  ['Datum', event.date && formatDate(event.date, 'sl-SI', LONG_DATE)],
  ['Ura', event.time_start?.slice(0, 5)],
)

const openEvent = (event: EventMessageData) => appLink(`/events?open=${event.id}`, 'Odpri v aplikaciji')

type Waiting = { name: string; places: number }

/** A hold ran out and someone is waiting. The app never gives the place away by itself. */
export function ownerPlaceFree(event: EventMessageData, freed: number, first: Waiting): EmailContent {
  return {
    subject: `Prosto mesto: ${event.name}`,
    title: 'Sprostilo se je mesto',
    intro: 'Plačila nismo prejeli v roku, zato se je mesto sprostilo. Dodelite ga lahko prvemu na čakalni listi.',
    rows: [
      ...ownerEventRows(event),
      ...rows(['Sproščena mesta', freed], ['Prvi na čakalni listi', first.name], ['Želi mest', first.places]),
    ],
    link: openEvent(event),
  }
}

export function ownerPaymentTooLate(signup: SignupMessageData, guestInformed: boolean): EmailContent {
  return {
    subject: `Plačilo je prispelo prepozno: ${signup.reference}`,
    title: 'Plačilo je prispelo prepozno',
    intro: 'Plačilo je prispelo, ko prijava ni več veljala. Vrnite denar ali se z gostom dogovorite drugače. Aplikacija denarja ne vrača.',
    rows: [
      ...ownerEventRows(signup.event),
      ...rows(
        ['Znesek', formatMoney(signup.amount_cents / 100, 'sl')],
        ['Število mest', signup.places],
        ['Ime', signup.name],
        ['Telefon', signup.phone],
        ['E-pošta', signup.email],
        ['Jezik gosta', LANGUAGE_NAMES[signup.language]],
        ['Opomba', signup.note],
        ['Referenca', signup.reference],
      ),
    ],
    note: guestInformed ? undefined : 'Pozor: e-poštnega sporočila gostu nismo mogli poslati. Obvestite ga sami.',
    link: openEvent(signup.event),
  }
}

/** After cancelling an event: everyone the email didn't reach. */
export function ownerTellThemYourself(event: EventMessageData, guests: Pick<SignupMessageData, 'name' | 'phone' | 'email'>[]): EmailContent {
  return {
    subject: `Obvestite goste sami: ${event.name}`,
    title: 'Teh gostov nismo mogli obvestiti',
    intro: 'Dogodek je odpovedan, spodnjim gostom pa e-poštnega sporočila nismo mogli poslati. Obvestite jih sami.',
    rows: [
      ...ownerEventRows(event),
      ...guests.map((guest) => ({ label: guest.name, value: [guest.phone, guest.email].filter(Boolean).join('\n') || 'brez kontakta' })),
    ],
    link: openEvent(event),
  }
}
