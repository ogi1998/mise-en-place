import { z } from 'zod'
import { DIETARY_OPTIONS, EU_ALLERGENS } from '@/lib/allergens'
import { AREA_WISHES } from '@/lib/bookings'
import { nameField, phoneField } from './fields'

const KNOWN_ALLERGENS = new Set([...DIETARY_OPTIONS, ...EU_ALLERGENS])

/** Body of POST /api/widget/book. The email comes from the verified login, never from here. */
export const bookingRequestSchema = z
  .object({
    restaurant_id: z.guid(),
    /** Only when the page asks for it; null = not asked. */
    area_wish: z.enum(AREA_WISHES).nullable().default(null),
    party_size: z.number().int().min(1).max(500),
    booking_date: z.iso.date(),
    slot_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    first_name: nameField,
    last_name: nameField,
    phone: phoneField,
    notes: z.string().trim().max(1000).nullish().transform((value) => value || null),
    // A returning guest can bring older values along; drop what is not on the list.
    allergens: z.array(z.string()).max(50).default([]).transform((list) => [...new Set(list)].filter((a) => KNOWN_ALLERGENS.has(a))),
    language: z.string().max(10).optional(),
  })
  .strict()
