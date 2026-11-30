import { z } from 'zod'

const optionalText = (max: number) => z.string().trim().max(max).nullable()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date').nullable()
const notesJson = z.object({ notes: z.string().max(2000) }).strict().nullable()

/**
 * Fields a manager may edit on a guest profile (GuestProfileModal).
 * `.strict()` rejects any other key, so system fields such as auth_user_id,
 * email, lifetime_spend or total_visits can never be set through this route.
 * All keys are optional so the route accepts partial updates.
 */
export const guestUpdateSchema = z
  .object({
    first_name: z.string().trim().max(100),
    last_name: z.string().trim().max(100),
    phone: optionalText(40),
    loyalty_tier: z.enum(['bronze', 'silver', 'gold', 'platinum']).nullable(),
    company: optionalText(200),
    company_position: optionalText(200),
    company_tax_id: optionalText(50),
    dietary_type: optionalText(50),
    seating_preference: optionalText(500),
    birthday: isoDate,
    anniversary: isoDate,
    favourite_food: notesJson,
    favourite_wine: notesJson,
    internal_notes: optionalText(5000),
    marketing_consent: z.boolean(),
  })
  .partial()
  .strict()

export type GuestUpdateInput = z.infer<typeof guestUpdateSchema>
