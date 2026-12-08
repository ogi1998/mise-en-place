import { z } from 'zod'
import { ONLINE_MAX_PARTY } from '@/lib/bookings'
import { today } from '@/lib/dates'

export const VAT_RATES = [22, 9.5, 5, 0] as const
export const MAX_PLACES_PER_SIGNUP = 8

/** Events may run past midnight (19:00–01:00), but only until this time; a later end before the start is a typo. */
const LATEST_NEXT_DAY_END = '06:00'

export const endsNextDay = (start: string, end: string) => end < start && end <= LATEST_NEXT_DAY_END

const number = (min: number, max: number) =>
  z.number(`From ${min} to ${max.toLocaleString('en-GB')}`).int('Use a whole number').min(min, `At least ${min}`).max(max, `At most ${max.toLocaleString('en-GB')}`)
const text = (max: number) => z.string().max(max, `At most ${max.toLocaleString('en-GB')} characters`)
const date = z.iso.date().nullable()
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable()

const longText = text(10_000)
const translation = z.object({ name: text(200), label: text(60), text: longText, included: longText }).strict()

/**
 * What the event form sends and the server saves. Only the name is needed for a draft; missingToPublish() says what
 * guests still need. Fields of another kind are allowed here and dropped by eventRow().
 */
export const eventSchema = z.object({
  kind: z.enum(['restaurant', 'standalone', 'package']),
  /** Slovenian, like texts.sl: the fallback for every language. */
  name: text(200).refine((value) => value.trim() !== '', 'Give it a name'),
  texts: z.object({
    sl: z.object({ label: text(60), text: longText, included: longText, menu: text(180) }).strict(),
    en: translation,
    it: translation,
    de: translation,
  }).strict(),
  notes: longText,
  is_public: z.boolean(),

  date,
  time_start: time,
  time_end: time,
  span: z.enum(['day', 'lunch', 'dinner']),
  arrival_times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).max(20),
  capacity: number(1, 10_000).nullable(),
  closes_hours: number(0, 8760),
  waiting_list: z.boolean(),

  weekdays: z.array(z.number().int().min(1).max(7)).max(7),
  valid_from: date,
  valid_until: date,
  daily_limit: number(1, 10_000).nullable(),
  /** The price of a package is for all of them together. */
  people_per_package: number(1, ONLINE_MAX_PARTY),

  price_mode: z.enum(['person', 'menu', 'free']),
  price_cents: z.number('Write the price like 45 or 45,50').int().min(1, 'At least €0.01').max(10_000_000, 'At most €100,000').nullable(),
  courses: number(1, 20).nullable(),
  min_places: number(1, MAX_PLACES_PER_SIGNUP),
  max_places: number(1, MAX_PLACES_PER_SIGNUP),
  payment_days: number(1, 30),
  vat_rate: z.literal(VAT_RATES),
}).strict().superRefine((event, context) => {
  const issue = (path: keyof typeof event, message: string) => context.addIssue({ code: 'custom', path: [path], message })

  if (event.kind === 'package') {
    if (event.valid_until && event.valid_until < today()) issue('valid_until', 'The last day has already passed')
    if (event.valid_from && event.valid_until && event.valid_from > event.valid_until) issue('valid_until', 'The last day must be after the first')
    return
  }
  if (event.date && event.date < today()) issue('date', 'This day has already passed')
  if (event.time_start && event.time_end && event.time_end <= event.time_start && !endsNextDay(event.time_start, event.time_end)) {
    issue('time_end', 'Must be after the start, or by 06:00 the next day')
  }
  if (event.min_places > event.max_places) issue('max_places', 'Must not be below the first number')
  if (event.capacity && event.min_places > event.capacity) issue('min_places', 'More than the event has places')
})

export type EventInput = z.infer<typeof eventSchema>

/** What guests still need before the event can be published, in words for "To publish, add …". */
export function missingToPublish(event: EventInput): string[] {
  const isPackage = event.kind === 'package'
  return [
    !event.name.trim() && 'a name',
    !isPackage && !event.date && 'the date',
    !isPackage && !(event.time_start && event.time_end) && 'the start and end time',
    !isPackage && !event.capacity && 'how many people',
    isPackage && event.weekdays.length === 0 && 'the weekdays',
    isPackage && !(event.valid_from && event.valid_until) && 'the first and last day',
    isPackage && !event.daily_limit && 'how many packages a day',
    (isPackage || event.price_mode !== 'free') && !event.price_cents && 'the price',
    !isPackage && event.price_mode === 'menu' && !event.courses && 'the number of courses',
  ].filter((part) => part !== false)
}

/** Bodies of the save routes. */
const saveSchema = z.object({ event: eventSchema, publish: z.boolean() }).strict()
/** `copy_of`: the event this one was duplicated from; its pictures are copied. */
export const eventCreateSchema = saveSchema.extend({ copy_of: z.guid().optional() })
/** `updated_at`: the version the form was opened with. */
export const eventUpdateSchema = saveSchema.extend({ updated_at: z.string().min(1) })
