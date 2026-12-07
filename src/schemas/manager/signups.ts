import { z } from 'zod'
import { LANGUAGES } from '@/lib/i18n/languages'
import { MAX_PLACES_PER_SIGNUP } from './events'

/** Staff add a guest to an event. Which payments and arrival times are possible depends on the event; see addedSignup(). */
export const signupSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(150, 'At most 150 characters'),
  email: z.string().trim().toLowerCase().max(254, 'This is not an email address').pipe(z.union([z.literal(''), z.email('This is not an email address')], 'This is not an email address')),
  phone: z.string().trim().regex(/^(\+?[\d ()/.-]{6,25})?$/, 'This is not a phone number'),
  places: z.number('From 1 to 8').int('Use a whole number').min(1, 'At least 1').max(MAX_PLACES_PER_SIGNUP, 'At most 8'),
  note: z.string().trim().max(2000, 'At most 2,000 characters'),
  language: z.enum(LANGUAGES),
  payment_method: z.enum(['bank_transfer', 'invoice', 'none']),
  /** Only for restaurant events with more than one arrival time. */
  arrival_time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
}).strict()

export type SignupInput = z.infer<typeof signupSchema>

export const signupActionSchema = z.object({ action: z.enum(['mark_paid', 'check_in', 'give_place', 'cancel', 'paid_too_late']) }).strict()

export type SignupAction = z.infer<typeof signupActionSchema>['action']
