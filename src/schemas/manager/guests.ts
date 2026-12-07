import { z } from 'zod'
import { today } from '@/lib/dates'
import { LANGUAGES } from '@/lib/i18n/languages'
import { STAFF_TAGS } from '@/services/manager/guests/types'
import { signupSchema } from './signups'

const tags = z.array(z.enum(STAFF_TAGS)).max(STAFF_TAGS.length).transform((list) => [...new Set(list)])
const { name, phone } = signupSchema.shape
const text = (max: number) => z.string().trim().max(max, `At most ${max.toLocaleString('en')} characters`)
const email = z.string().trim().toLowerCase()
  .min(1, { error: 'Enter an email address', abort: true })
  .max(254, 'This is not an email address')
  .pipe(z.email('This is not an email address'))

/**
 * Add guest. Name and email are needed (developer, 7 Dec 2026; the spec needs only the name, the client is asked).
 * In the other fields an empty text means nothing was entered.
 */
export const newGuestSchema = z.object({ name, email, phone, country: text(60), allergies: text(1000), notes: text(5000), tags }).strict()

export type NewGuest = z.infer<typeof newGuestSchema>

const orNull = (value: string) => value || null
export const FIRST_BIRTHDAY = '1900-01-01'
const birthday = z.string()
  .refine((value) => value === '' || z.iso.date().safeParse(value).success, { error: 'This is not a date', abort: true })
  // '88' typed as the year arrives as 0088.
  .refine((value) => value === '' || value >= FIRST_BIRTHDAY, 'Enter the full year of birth, e.g. 1988')
  .refine((value) => value <= today(), 'This day is in the future. Choose the year the guest was born.')

/** The fields of the profile as typed; each is saved on its own. Empty clears it. */
export const guestFieldSchemas = {
  name,
  email,
  phone: phone.transform(orNull),
  country: text(60).transform(orNull),
  language: z.union([z.literal(''), z.enum(LANGUAGES)]).transform((value) => value || null),
  favourite_dish: text(2000).transform(orNull),
  favourite_wine: text(2000).transform(orNull),
  seating: text(1000).transform(orNull),
  allergies: text(1000).transform(orNull),
  diet: text(1000).transform(orNull),
  birthday: birthday.transform(orNull),
  notes: text(5000).transform(orNull),
}

/** Erase guest: what staff typed to confirm, see confirmsErase(). */
export const eraseGuestSchema = z.object({ confirm: z.string().max(300) }).strict()

/** A change to a guest: one or more fields, or the tags. */
export const guestChangeSchema = z.object({ ...guestFieldSchemas, tags }).partial().strict().refine((change) => Object.keys(change).length > 0)
