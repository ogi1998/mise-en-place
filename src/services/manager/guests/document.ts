import { formatDate, formatTime } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { GUEST_DATA_TEXTS } from '@/lib/i18n/guest-data'
import { formatMoney, LANGUAGE_NAMES, LOCALES, type Language } from '@/lib/i18n/languages'
import { voucherItem } from '@/lib/i18n/vouchers'
import type { DeliveryAddress, Voucher } from '@/services/manager/vouchers/types'

type Texts = (typeof GUEST_DATA_TEXTS)[Language]
type SectionKey = keyof Texts['sections']
type Data = Record<string, unknown>
/** What guest_export() in the database returns. Empty columns are left out. */
export type GuestExport = { guest_book?: Data } & Record<Exclude<SectionKey, 'guest_book'>, Data[]>

type Tools = { language: Language; t: Texts; row: Data }
type Show = (value: unknown, tools: Tools) => string
/** The columns a line is made of, its label, and how the first column is written. */
type Line = [columns: string | string[], label: keyof Texts['fields'], show?: Show]

const date: Show = (value, { language }) => formatDate(String(value), LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })
const moment: Show = (value, tools) => `${date(value, tools)}, ${formatTime(String(value))}`
const euros: Show = (value, { language }) => formatMoney(Number(value), language)
const yesNo: Show = (value, { t }) => (value ? t.yes : t.no)
const languageName: Show = (value) => LANGUAGE_NAMES[value as Language] ?? String(value)
const list: Show = (value) => (value as string[]).join(', ')
/** A word the app stores, in the guest's language; one we don't know is shown as it is. */
const word = (words: (t: Texts) => Record<string, string>): Show => (value, { t }) => words(t)[String(value)] ?? String(value)
const allergens: Show = (value, { language }) => {
  const { allergen_labels, dietary_labels } = BOOKING_TEXTS[language]
  return (value as string[]).map((item) => allergen_labels[item] ?? dietary_labels[item] ?? item).join(', ')
}

const LINES: Record<SectionKey, Line[]> = {
  guest_book: [
    ['name', 'name'], ['email', 'email'], ['phone', 'phone'], ['country', 'country'], ['language', 'language', languageName], ['birthday', 'birthday', date],
    ['tags', 'tags', (value, tools) => (value as string[]).map((tag) => word((t) => t.tags)(tag, tools)).join(', ')],
    ['favourite_dish', 'dish'], ['favourite_wine', 'wine'], ['seating', 'seating'], ['allergies', 'allergies'], ['diet', 'diet'], ['notes', 'staff_notes'],
    ['aliases', 'aliases', list], ['created_at', 'saved', moment], ['updated_at', 'changed', moment],
  ],
  contact_details: [
    [['first_name', 'last_name'], 'name', (_, { row }) => [row.first_name, row.last_name].filter(Boolean).join(' ')], ['email', 'email'], ['phone', 'phone'], ['language', 'language', languageName],
    ['allergens', 'allergies', allergens], ['company', 'company'], ['company_position', 'position'], ['company_tax_id', 'tax_id'], ['marketing_consent', 'marketing', yesNo], ['created_at', 'saved', moment],
  ],
  bookings: [
    ['booking_date', 'date', date], [['start_time', 'end_time'], 'time', (_, { row }) => `${formatTime(String(row.start_time))}–${formatTime(String(row.end_time))}`],
    ['party_size', 'guests'], ['area', 'area'], ['area_wish', 'area_wish', word((t) => t.area_wish)], ['table_note', 'table'], [['package', 'package_count'], 'package', (_, { row }) => `${row.package_count} × ${row.package}`], ['package_cents', 'amount', (value, tools) => euros(Number(value) / 100, tools)], ['payment_due_at', 'pay_until', moment], ['paid_at', 'paid', moment], ['status', 'status', word((t) => t.booking_status)], ['booking_number', 'number'], ['source', 'source', word((t) => t.source)],
    ['notes', 'guest_note'], ['guest_message', 'message'], ['allergens', 'allergies', allergens], ['allergy_note', 'allergies'], ['occasion', 'occasion'], ['internal_notes', 'staff_notes'], ['company_name', 'company'], ['spend_amount', 'spend', euros],
    ['cancellation_reason', 'reason'], ['language', 'language', languageName], ['created_at', 'saved', moment], ['confirmed_at', 'confirmed', moment], ['cancelled_at', 'cancelled', moment], ['consent_at', 'consent', moment], ['newsletter', 'marketing', yesNo],
  ],
  vouchers: [
    ['code', 'number'], ['order_number', 'order_number'], ['voucher_number', 'voucher_number'], [['type', 'amount', 'courses', 'hotel_addon', 'wine_guests', 'guests', 'wines', 'nights'], 'item', (_, { row, language }) => voucherItem(row as Voucher, language) ?? String(row.type)], ['price_cents', 'amount', (value, tools) => euros(Number(value) / 100, tools)], ['pay_until', 'pay_until', date],
    ['status', 'status', word((t) => t.voucher_status)], ['buyer_name', 'name'], ['buyer_email', 'email'], ['buyer_phone', 'phone'], ['recipient_name', 'recipient'], ['dedication', 'dedication'], ['buyer_note', 'guest_note'],
    ['delivery_type', 'delivery', word((t) => t.delivery)],
    ['delivery_address', 'address', (value) => { const { street, postal_code, city, country } = value as DeliveryAddress; return [street, [postal_code, city].filter(Boolean).join(' '), country].filter(Boolean).join(', ') }],
    ['language', 'language', languageName], ['created_at', 'saved', moment], ['paid_on', 'paid', date], ['paid_note', 'staff_notes'], ['issued_at', 'issued', moment], ['expires_at', 'valid_until', date], ['redeemed_at', 'redeemed', moment], ['voided_at', 'cancelled', moment], ['void_reason', 'reason'], ['consent_at', 'consent', moment], ['newsletter', 'marketing', yesNo],
  ],
  voucher_drafts: [
    ['name', 'name'], ['email', 'email'], ['phone', 'phone'], [['street', 'postal_code', 'city'], 'address', (_, { row }) => [row.street, [row.postal_code, row.city].filter(Boolean).join(' ')].filter(Boolean).join(', ')],
    ['recipient', 'recipient'], ['note', 'guest_note'], ['created_at', 'saved', moment],
  ],
  event_signups: [
    ['event', 'name'], ['event_date', 'date', date], ['arrival_time', 'time', (value) => String(value).slice(0, 5)], ['reference', 'number'], ['places', 'places'], ['state', 'status', word((t) => t.signup_state)],
    ['name', 'name'], ['email', 'email'], ['phone', 'phone'], ['note', 'guest_note'], ['amount_cents', 'amount', (value, tools) => euros(Number(value) / 100, tools)], ['payment_method', 'payment', word((t) => t.payment)],
    ['paid_at', 'paid', moment], ['hold_expires_at', 'held_until', moment], ['checked_in_at', 'checked_in', moment], ['consent_at', 'consent', moment], ['language', 'language', languageName], ['created_at', 'saved', moment],
  ],
  messages_sent: [
    ['type', 'message', word((t) => t.message_type)], ['recipient', 'sent_to'], ['status', 'status', word((t) => t.message_status)], ['language', 'language', languageName],
    ['created_at', 'saved', moment], ['sent_at', 'sent', moment],
  ],
}

/** These become the heading of a booking, voucher, … instead of a line. */
const HEADINGS: Partial<Record<SectionKey, string[]>> = {
  bookings: ['booking_date', 'start_time'], vouchers: ['code'], event_signups: ['event'], messages_sent: ['type'],
}

/** Say nothing about the guest: switches and times the app keeps for itself. */
const TECHNICAL = ['updated_at', 'erased_at', 'is_delayed', 'delay_notified_at', 'reminder_sent_at', 'marks', 'is_walkin', 'previous_status', 'over_limit', 'is_gift', 'is_practice', 'price_parts']

const columnsOf = ([columns]: Line) => (typeof columns === 'string' ? [columns] : columns)

/** Columns of an export that the document would leave out by mistake. A new column needs a line above, or a place in TECHNICAL. */
export function forgottenColumns(data: GuestExport): string[] {
  return (Object.keys(data) as SectionKey[]).flatMap((section) => {
    const known = new Set([...(LINES[section] ?? []).flatMap(columnsOf), ...(section === 'guest_book' ? [] : TECHNICAL)])
    return [data[section] ?? []].flat().flatMap((row) => Object.keys(row)).filter((column) => !known.has(column)).map((column) => `${section}.${column}`)
  })
}

export type DocumentSection = { title: string; records: { heading: string | null; lines: { label: string; value: string }[] }[] }

const isEmpty = (value: unknown) => value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)

/** Everything in an export as headings and lines a guest can read, in their language. */
export function guestDocument(data: GuestExport, language: Language): DocumentSection[] {
  const t = GUEST_DATA_TEXTS[language]
  return (Object.keys(LINES) as SectionKey[]).map((section) => ({
    title: t.sections[section],
    records: [data[section] ?? []].flat().map((row) => {
      const write = ([columns, label, show = String]: Line) => ({ label: t.fields[label], value: show(row[[columns].flat()[0]], { language, t, row }) })
      const isHeading = (line: Line) => !!HEADINGS[section]?.includes(columnsOf(line)[0])
      const filled = LINES[section].filter((line) => columnsOf(line).some((column) => !isEmpty(row[column])))
      return {
        heading: filled.filter(isHeading).map((line) => write(line).value).join(', ') || null,
        lines: filled.filter((line) => !isHeading(line)).map(write),
      }
    }),
  }))
}
