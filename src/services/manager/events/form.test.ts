import { describe, expect, it } from 'vitest'
import { addDays, today } from '@/lib/dates'
import { eventSchema, missingToPublish, type EventInput } from '@/schemas/manager/events'
import type { Database } from '@/types/supabase'
import { changeKind, chosenArrivals, copiedEvent, eventFormValues, eventRow, newEvent, parsePrice, possibleArrivals, receiptLine } from './form'

const TODAY = today()
const LIMITS = { standard: 60, days: {} }
const event = (changes: Partial<EventInput> = {}, kind: EventInput['kind'] = 'standalone'): EventInput => ({ ...newEvent(kind, TODAY, LIMITS), name: 'Večer', ...changes })
const problems = (changes: Partial<EventInput>, kind?: EventInput['kind']) =>
  eventSchema.safeParse(event(changes, kind)).error?.issues.map((issue) => issue.path.join('.')) ?? []

describe('a draft', () => {
  it.each(['restaurant', 'standalone', 'package'] as const)('%s needs only a name', (kind) => {
    expect(problems({}, kind)).toEqual([])
    expect(problems({ name: '  ' }, kind)).toEqual(['name'])
  })

  it.each<[string, Partial<EventInput>, string]>([
    ['a day that has passed', { date: addDays(TODAY, -1) }, 'date'],
    ['13:45 to 10:15', { time_start: '13:45', time_end: '10:15' }, 'time_end'],
    ['the same start and end', { time_start: '19:00', time_end: '19:00' }, 'time_end'],
    ['people per booking 5 to 4', { min_places: 5, max_places: 4 }, 'max_places'],
    ['people per booking up to 9', { max_places: 9 }, 'max_places'],
    ['more people per booking than places', { capacity: 2, min_places: 3 }, 'min_places'],
    ['0 places', { capacity: 0 }, 'capacity'],
    ['a price that is not a number', { price_cents: NaN }, 'price_cents'],
    ['21 courses', { courses: 21 }, 'courses'],
    ['a name over 200 characters', { name: 'x'.repeat(201) }, 'name'],
    ['31 days to pay', { payment_days: 31 }, 'payment_days'],
  ])('refuses %s', (_, changes, path) => expect(problems(changes)).toEqual([path]))

  it('takes 19:00 to 01:00 and today', () => expect(problems({ date: TODAY, time_start: '19:00', time_end: '01:00' })).toEqual([]))

  it('refuses unknown fields and a package that ends before it starts', () => {
    expect(eventSchema.safeParse({ ...event(), status: 'published' }).success).toBe(false)
    expect(problems({ valid_from: addDays(TODAY, 5), valid_until: addDays(TODAY, 4) }, 'package')).toEqual(['valid_until'])
    expect(problems({ valid_from: addDays(TODAY, -9), valid_until: addDays(TODAY, -1) }, 'package')).toEqual(['valid_until'])
  })
})

describe('to publish', () => {
  it('an event needs a price, unless it is free', () => {
    expect(missingToPublish(event())).toEqual(['the price'])
    expect(missingToPublish(event({ price_cents: 4500 }))).toEqual([])
    expect(missingToPublish(event({ price_mode: 'free' }))).toEqual([])
    expect(missingToPublish(event({ price_mode: 'menu', price_cents: 4500, courses: null }))).toEqual(['the number of courses'])
    expect(missingToPublish(event({ date: null, time_end: null, capacity: null, price_mode: 'free' }))).toEqual(['the date', 'the start and end time', 'how many people'])
  })

  it('a package needs weekdays, dates, a daily limit and always a price', () => {
    expect(missingToPublish(event({ price_mode: 'free' }, 'package'))).toEqual(['the weekdays', 'the first and last day', 'how many packages a day', 'the price'])
    expect(missingToPublish(event({ weekdays: [4], valid_from: TODAY, valid_until: TODAY, daily_limit: 3, price_cents: 19000 }, 'package'))).toEqual([])
  })
})

describe('saving', () => {
  it('drops what belongs to another kind or price choice', () => {
    const texts = event().texts
    const full = event({ texts: { ...texts, sl: { label: ' Delavnica ', text: '', included: 'Vino', menu: 'Zimski' } }, courses: 5, price_cents: 100, weekdays: [1], daily_limit: 2, valid_from: TODAY, arrival_times: ['19:30'], span: 'lunch' })
    expect(eventRow({ ...full, price_mode: 'free' })).toMatchObject({ price_cents: null, courses: null, weekdays: [], daily_limit: null, valid_from: null, arrival_times: [], span: 'day', texts: { sl: { label: 'Delavnica' } } })
    expect(eventRow({ ...full, kind: 'package', price_mode: 'free', is_public: false })).toMatchObject({ date: null, time_start: null, capacity: null, price_mode: 'person', price_cents: 100, is_public: true, waiting_list: false, texts: { sl: { label: 'Delavnica', included: 'Vino' } } })
    expect(eventRow({ ...full, kind: 'restaurant', price_mode: 'menu' })).toMatchObject({ span: 'lunch', arrival_times: ['19:30'], courses: 5, texts: { sl: { menu: 'Zimski' } } })
  })

  it('and opening again gives the same event', () => {
    const before = event({ price_cents: 4550, time_end: '01:00', arrival_times: ['19:00', '20:00'], notes: 'Za ekipo' }, 'restaurant')
    const row = { ...eventRow(before), time_start: '19:00:00', time_end: '01:00:00', arrival_times: ['19:00:00', '20:00:00'] }
    expect(eventFormValues(row as unknown as Database['public']['Tables']['events']['Row'])).toEqual(before)
  })
})

it('a copy can be saved, but needs a new date to be published', () => {
  const copy = copiedEvent(event({ price_cents: 4500, date: '2020-01-01' }))
  expect(copy).toMatchObject({ name: 'Večer', price_cents: 4500, time_start: '19:00', date: null })
  expect(eventSchema.safeParse(copy).success).toBe(true)
  expect(missingToPublish(copy)).toEqual(['the date'])
  const pack = copiedEvent(event({ weekdays: [4], valid_from: '2020-01-01', valid_until: '2020-02-01', daily_limit: 3, price_cents: 100 }, 'package'))
  expect(missingToPublish(pack)).toEqual(['the first and last day'])
})

it('changing the kind keeps what staff typed', () => {
  const texts = event().texts
  const own = event({ capacity: 8, texts: { ...texts, sl: { ...texts.sl, label: 'Kuharska delavnica' } } })
  expect(changeKind(own, 'package', TODAY, LIMITS)).toMatchObject({ kind: 'package', name: 'Večer', capacity: 8, texts: { sl: { label: 'Kuharska delavnica' } } })
  expect(changeKind(event(), 'package', TODAY, LIMITS).texts.sl.label).toBe('Paket')
  expect(changeKind(event({}, 'package'), 'restaurant', TODAY, LIMITS)).toMatchObject({ capacity: 60, time_start: '19:00', date: addDays(TODAY, 21) })
})

it('arrival times follow the hours', () => {
  expect(possibleArrivals({ time_start: '12:00', time_end: '15:00' })).toEqual(['12:00', '12:30', '13:00', '13:30'])
  expect(possibleArrivals({ time_start: '23:00', time_end: '02:00' })).toEqual(['23:00', '23:30', '00:00', '00:30'])
  expect(possibleArrivals({ time_start: '12:00', time_end: null })).toEqual([])
  const hours = { time_start: '18:00', time_end: '22:00' }
  expect(chosenArrivals({ ...hours, arrival_times: ['19:00', '12:00', '18:30'] })).toEqual(['18:30', '19:00'])
  expect(chosenArrivals({ ...hours, arrival_times: ['12:00'] })).toEqual(['18:00'])
})

it('writes the receipt line in Slovenian', () => {
  const texts = event().texts
  const line = (changes: Partial<EventInput>) => receiptLine(event(changes), 2)?.replace(/ /g, ' ')
  expect(line({ price_cents: 4500, texts: { ...texts, sl: { ...texts.sl, label: 'Kuharska delavnica' } } })).toBe('Kuharska delavnica · 2 × 45,00 €')
  expect(line({ price_mode: 'menu', price_cents: 9500, courses: 7 })).toBe('Degustacijski meni, 7 hodov · 2 × 95,00 €')
  expect(line({ price_mode: 'menu', price_cents: 9500, courses: 3, texts: { ...texts, sl: { ...texts.sl, menu: 'Zimski meni' } } })).toBe('Zimski meni, 3 hodi · 2 × 95,00 €')
  expect([line({ price_mode: 'free', price_cents: 100 }), line({ price_cents: null })]).toEqual([undefined, undefined])
})

it.each([['45', 4500], ['45,5', 4550], [' 45.50 € ', 4550], ['0,01', 1], ['19,99', 1999], ['', null], ['abc', NaN], ['45,505', NaN], ['-5', NaN], ['1.000,00', NaN]])(
  'reads the price %j', (text, cents) => expect(parsePrice(text)).toBe(cents),
)

it('a restaurant event starts with the guest limit of its day', () => {
  const day = addDays(TODAY, 21)
  expect(newEvent('restaurant', TODAY, { standard: 60, days: { [day]: 45 } }).capacity).toBe(45)
  expect(newEvent('restaurant', TODAY, { standard: 60, days: { [day]: 0 } }).capacity).toBe(1)
  expect(newEvent('standalone', TODAY, LIMITS).capacity).toBe(12)
})
