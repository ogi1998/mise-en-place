import { z } from 'zod'
import { LANGUAGES } from '@/lib/i18n/languages'
import { emailField, nameField, optional, phoneField } from './fields'

/** Who signs up. The event page checks this step with the same schema. */
export const signupDetailsSchema = z.object({
  first_name: nameField,
  last_name: nameField,
  email: emailField,
  phone: phoneField,
  note: optional(z.string().trim().max(2000)),
})

/** Body of POST /api/widget/events/[id]/signups. The email comes from the login; price, state and deadlines from the event. */
export const eventSignupSchema = signupDetailsSchema
  .omit({ email: true })
  .extend({
    /** What the page offered; if that has changed meanwhile, the guest is asked again. */
    intent: z.enum(['book', 'wait']),
    places: z.number().int().min(1).max(8),
    arrival_time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    language: z.enum(LANGUAGES),
    consent: z.literal(true),
  })
  .strict()

export type EventSignupInput = z.infer<typeof eventSignupSchema>
