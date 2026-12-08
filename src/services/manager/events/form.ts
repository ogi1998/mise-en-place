import { addDays } from '@/lib/dates'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney } from '@/lib/i18n/languages'
import type { EventInput } from '@/schemas/manager/events'
import { limitOn, type GuestLimits } from '@/services/bookings/guest-limit'
import { eventMinutes } from '@/services/guest/table/times'
import type { Database } from '@/types/supabase'
import type { EventKind } from './types'

type Row = Database['public']['Tables']['events']['Row']
type Texts = EventInput['texts']
type PriceMode = EventInput['price_mode']

const NO_TEXTS: Texts = {
  sl: { label: '', text: '', included: '', menu: '' },
  en: { name: '', label: '', text: '', included: '' },
  it: { name: '', label: '', text: '', included: '' },
  de: { name: '', label: '', text: '', included: '' },
}

/** People per booking; picking a price choice sets them again. */
export function defaultPlaces(mode: PriceMode) {
  return { min_places: mode === 'menu' ? 2 : 1, max_places: 8 }
}

/** A restaurant event starts with as many places as the day's guest limit. */
export const dayPlaces = (limits: GuestLimits, date: string | null) => Math.max(1, limitOn(limits, date))

/** A new event: three weeks from now, so a draft needs nothing but a name. */
export function newEvent(kind: EventKind, today: string, limits: GuestLimits): EventInput {
  const date = addDays(today, 21)
  const price_mode: PriceMode = kind === 'restaurant' ? 'menu' : 'person'
  const isPackage = kind === 'package'
  return {
    kind,
    name: '',
    texts: { ...NO_TEXTS, sl: { ...NO_TEXTS.sl, label: EVENT_TEXTS.sl.label[kind] } },
    notes: '',
    is_public: true,
    date: isPackage ? null : date,
    time_start: isPackage ? null : '19:00',
    time_end: isPackage ? null : '23:00',
    span: 'day',
    arrival_times: [],
    capacity: isPackage ? null : kind === 'restaurant' ? dayPlaces(limits, date) : 12,
    closes_hours: 24,
    waiting_list: true,
    weekdays: [],
    valid_from: null,
    valid_until: null,
    daily_limit: null,
    people_per_package: 2,
    price_mode,
    price_cents: null,
    courses: price_mode === 'menu' ? 5 : null,
    ...defaultPlaces(price_mode),
    payment_days: 3,
    vat_rate: 22,
  }
}

/** Another kind for an event that has no signups yet: keeps what staff typed, fills what the new kind needs. */
export function changeKind(event: EventInput, kind: EventKind, today: string, limits: GuestLimits): EventInput {
  const fresh = newEvent(kind, today, limits)
  const label = event.texts.sl.label
  const untouched = !label || label === EVENT_TEXTS.sl.label[event.kind]
  return {
    ...event,
    kind,
    texts: { ...event.texts, sl: { ...event.texts.sl, label: untouched ? fresh.texts.sl.label : label } },
    date: event.date ?? fresh.date,
    time_start: event.time_start ?? fresh.time_start,
    time_end: event.time_end ?? fresh.time_end,
    capacity: event.capacity ?? fresh.capacity,
  }
}

/** For Duplicate: everything except the days. */
export function copiedEvent(event: EventInput): EventInput {
  return { ...event, date: null, valid_from: null, valid_until: null }
}

const hhmm = (time: string | null) => time?.slice(0, 5) ?? null

export function eventFormValues(row: Row): EventInput {
  const saved = (row.texts ?? {}) as Partial<Record<keyof Texts, Record<string, string>>>
  const texts = Object.fromEntries(
    Object.entries(NO_TEXTS).map(([language, blank]) => [language, { ...blank, ...saved[language as keyof Texts] }]),
  ) as Texts
  return {
    kind: row.kind as EventKind,
    name: row.name,
    texts,
    notes: row.notes ?? '',
    is_public: row.is_public,
    date: row.date,
    time_start: hhmm(row.time_start),
    time_end: hhmm(row.time_end),
    span: row.span as EventInput['span'],
    arrival_times: row.arrival_times.map((time) => time.slice(0, 5)),
    capacity: row.capacity,
    closes_hours: row.closes_hours,
    waiting_list: row.waiting_list,
    weekdays: row.weekdays,
    valid_from: row.valid_from,
    valid_until: row.valid_until,
    daily_limit: row.daily_limit,
    people_per_package: row.people_per_package,
    price_mode: row.price_mode as PriceMode,
    price_cents: row.price_cents,
    courses: row.courses,
    min_places: row.min_places,
    max_places: row.max_places,
    payment_days: row.payment_days,
    vat_rate: row.vat_rate as EventInput['vat_rate'],
  }
}

/** The columns to save. Drops what doesn't belong to the kind or price choice, and empty texts. */
export function eventRow(event: EventInput) {
  const isPackage = event.kind === 'package'
  const isRestaurant = event.kind === 'restaurant'
  const price_mode: PriceMode = isPackage ? 'person' : event.price_mode

  const texts = Object.fromEntries(
    Object.entries(event.texts).map(([language, fields]) => [
      language,
      Object.fromEntries(
        Object.entries(fields)
          .map(([key, value]) => [key, value.trim()])
          .filter(([key, value]) => value && (key !== 'included' || isPackage) && (key !== 'menu' || price_mode === 'menu')),
      ),
    ]).filter(([, fields]) => Object.keys(fields).length > 0),
  )

  return {
    kind: event.kind,
    name: event.name.trim(),
    texts,
    notes: event.notes.trim() || null,
    is_public: isPackage || event.is_public,
    date: isPackage ? null : event.date,
    time_start: isPackage ? null : event.time_start,
    time_end: isPackage ? null : event.time_end,
    span: isRestaurant ? event.span : 'day',
    arrival_times: isRestaurant ? chosenArrivals(event) : [],
    capacity: isPackage ? null : event.capacity,
    closes_hours: event.closes_hours,
    waiting_list: !isPackage && event.waiting_list,
    weekdays: isPackage ? [...new Set(event.weekdays)].sort() : [],
    valid_from: isPackage ? event.valid_from : null,
    valid_until: isPackage ? event.valid_until : null,
    daily_limit: isPackage ? event.daily_limit : null,
    people_per_package: event.people_per_package,
    price_mode,
    price_cents: price_mode === 'free' ? null : event.price_cents,
    courses: price_mode === 'menu' ? event.courses : null,
    min_places: event.min_places,
    max_places: event.max_places,
    payment_days: event.payment_days,
    vat_rate: event.vat_rate,
  }
}

type Hours = Pick<EventInput, 'time_start' | 'time_end'>

/** Every half hour from the start until 90 minutes before the end, at most 8. */
export function possibleArrivals({ time_start, time_end }: Hours): string[] {
  const minutes = eventMinutes(time_start, time_end)
  if (!minutes) return []
  const times: string[] = []
  for (let at = minutes.startMin; at <= Math.max(minutes.startMin, minutes.endMin - 90) && times.length < 8; at += 30) {
    times.push(`${String(Math.floor(at / 60) % 24).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`)
  }
  return times
}

/** The chosen times that still fit the event's hours; without any, everyone arrives at the start. */
export function chosenArrivals(event: Hours & Pick<EventInput, 'arrival_times'>): string[] {
  const possible = possibleArrivals(event)
  const chosen = possible.filter((time) => event.arrival_times.includes(time))
  return chosen.length ? chosen : possible.slice(0, 1)
}

/** 'Kuharska delavnica · 2 × 45,00 €', always in Slovenian like the receipt; null when there is nothing to pay. */
export function receiptLine(event: Pick<EventInput, 'kind' | 'price_mode' | 'price_cents' | 'courses' | 'texts'>, places: number): string | null {
  const { sl } = EVENT_TEXTS
  if (event.price_mode === 'free' || !event.price_cents) return null
  const item = event.price_mode === 'menu'
    ? [event.texts.sl.menu.trim() || sl.menu, event.courses && sl.courses(event.courses)].filter(Boolean).join(', ')
    : event.texts.sl.label.trim() || sl.label[event.kind]
  return `${item} · ${places} × ${formatMoney(event.price_cents / 100, 'sl')}`
}

/** '45', '45,5' or '45.50' → cents; null when empty, NaN when it is not a price. */
export function parsePrice(text: string): number | null {
  const clean = text.replace(/[\s€]/g, '').replace(',', '.')
  if (!clean) return null
  return /^\d{1,7}(\.\d{1,2})?$/.test(clean) ? Math.round(Number(clean) * 100) : NaN
}
