import { z } from 'zod'
import { EU_ALLERGENS } from '@/lib/allergens'
import { AREA_WISHES, ONLINE_MAX_PARTY } from '@/lib/bookings'
import { nameField, optional, phoneField } from './fields'

/** Allergies and note together. */
export const MAX_NOTES = 300

/**
 * Body of POST /api/widget/book. The email comes from the verified login, never from here. `notes` has the note and what
 * the guest wrote about allergies, see bookingNotes().
 */
export const bookingRequestSchema = z
  .object({
    restaurant_id: z.guid(),
    /** Only when the page asks for it; null = either, or not asked. */
    area_wish: z.enum(AREA_WISHES).nullable().default(null),
    party_size: z.number().int().min(1).max(ONLINE_MAX_PARTY),
    booking_date: z.iso.date(),
    slot_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    /** The price the guest saw: when it has changed, they are asked again. */
    package: z.object({ id: z.guid(), count: z.number().int().min(1).max(ONLINE_MAX_PARTY), price_cents: z.number().int().min(1) }).strict().nullable().default(null),
    first_name: nameField,
    last_name: nameField,
    phone: optional(phoneField),
    // A little longer than the field: bookingNotes() adds a label.
    notes: optional(z.string().trim().max(MAX_NOTES + 20)),
    allergens: z.array(z.enum(EU_ALLERGENS as [string, ...string[]])).max(EU_ALLERGENS.length).default([]).transform((list) => [...new Set(list)]),
    consent: z.literal(true),
    newsletter: z.boolean().default(false),
    language: z.string().max(10).optional(),
  })
  .strict()

/** One text for staff, so the kitchen sees at once what is about allergies. */
export function bookingNotes(allergyNote: string, note: string): string | null {
  return [allergyNote.trim() && `Allergies: ${allergyNote.trim()}`, note.trim()].filter(Boolean).join('\n') || null
}

/** '+386' and '041 123 456' → '+386 41 123 456'. A number that already has its country code stays. */
export function fullPhone(dialCode: string, number: string): string {
  const typed = number.trim()
  if (!typed) return ''
  if (typed.startsWith('+')) return typed
  return typed.startsWith('00') ? `+${typed.slice(2)}` : `${dialCode} ${typed.replace(/^\(?0\)?/, '').trim()}`
}
