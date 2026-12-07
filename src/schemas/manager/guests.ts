import { z } from 'zod'
import { STAFF_TAGS } from '@/services/manager/guests/types'
import { signupSchema } from './signups'

const tags = z.array(z.enum(STAFF_TAGS)).max(STAFF_TAGS.length).transform((list) => [...new Set(list)])

/**
 * Add guest. Name and email are needed (developer, 7 Dec 2026; the spec needs only the name, the client is asked).
 * In the other fields an empty text means nothing was entered.
 */
export const newGuestSchema = signupSchema.pick({ name: true, phone: true }).extend({
  email: z.string().trim().toLowerCase().min(1, { error: 'Enter an email address', abort: true }).max(254, 'This is not an email address').pipe(z.email('This is not an email address')),
  country: z.string().trim().max(60, 'At most 60 characters'),
  allergies: z.string().trim().max(1000, 'At most 1,000 characters'),
  notes: z.string().trim().max(5000, 'At most 5,000 characters'),
  tags,
}).strict()

export type NewGuest = z.infer<typeof newGuestSchema>

/** A change to a guest. The profile (#61) adds its fields here. */
export const guestChangeSchema = z.object({ tags }).strict()

export type GuestChange = z.infer<typeof guestChangeSchema>
