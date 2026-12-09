import { z } from 'zod'
import { AREA_WISHES, BOOKING_ACTIONS, MAX_MINUTES, MIN_MINUTES, STANDARD_MINUTES, TABLE_NOTE_MAX } from '@/lib/bookings'
import { LANGUAGES } from '@/lib/i18n/languages'

const text = (max: number) => z.string().trim().max(max).nullable().transform((value) => value || null)

/** What staff can write to the guest when they cancel. */
export const GUEST_MESSAGE_MAX = 500

/** "Add anyway": staff saw that the day is full. */
const over_limit = z.boolean().default(false)

const fields = {
  notes: text(1000),
  table_note: text(TABLE_NOTE_MAX),
  area_wish: z.enum(AREA_WISHES).nullable(),
  allergy_note: text(300),
  occasion: text(60),
}

/** What staff write in a new booking (#76). The database has the same limits for allergies and occasion. */
export const NEW_BOOKING_LIMITS = { name: 80, phone: 40, notes: 500, allergy_note: 300, occasion: 60, guests: 60 } as const

/** How a booking came in, as staff choose it. 'manual' is "Other"; 'online' is only for the guest pages. */
export const STAFF_SOURCES = ['phone', 'walk_in', 'email', 'manual'] as const

/** A guest typed into the form: the server links an existing guest by email, or adds a new one. */
const newGuest = z
  .object({
    name: z.string().trim().min(1).max(NEW_BOOKING_LIMITS.name),
    email: z.email().trim().toLowerCase().nullable(),
    phone: text(NEW_BOOKING_LIMITS.phone),
  })
  .strict()

/** Body of POST /api/manager/bookings. */
export const bookingCreateSchema = z
  .object({
    date: z.iso.date(),
    /** On the Ljubljana clock */
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    minutes: z.number().int().min(MIN_MINUTES).max(MAX_MINUTES).default(STANDARD_MINUTES),
    party_size: z.number().int().min(1).max(NEW_BOOKING_LIMITS.guests),
    /** A guest who has booked before (Duplicate), or one typed in; neither = no guest. */
    guest_id: z.guid().nullable().default(null),
    guest: newGuest.nullable().default(null),
    /** The language of the guest's emails; left out, the one of their last booking. */
    language: z.enum(LANGUAGES).nullable().default(null),
    source: z.enum(STAFF_SOURCES).default('manual'),
    over_limit,
    /** "Add anyway": staff saw that the restaurant is closed. */
    on_closed_date: z.boolean().default(false),
    /** Email the guest that the table is booked. */
    send_confirmation: z.boolean().default(false),
    ...fields,
    notes: text(NEW_BOOKING_LIMITS.notes),
  })
  .strict()
  .refine((booking) => !(booking.guest_id && booking.guest))

/** Body of PATCH /api/manager/bookings/[id]: only what changes. The status has its own route, and so has moving. */
export const bookingChangeSchema = z
  .object({
    ...fields,
    internal_notes: text(5000),
    is_delayed: z.boolean(),
    spend_amount: z.number().min(0).max(1_000_000).nullable(),
    party_size: z.number().int().min(1).max(NEW_BOOKING_LIMITS.guests),
    /** A new length; the start stays. */
    minutes: z.number().int().min(MIN_MINUTES).max(MAX_MINUTES),
    /** Name and contact as staff typed them: the booking gets a guest who says exactly that, or a new one (#76's rule). */
    guest: newGuest,
  })
  .partial()
  .extend({
    /** `updated_at` as staff saw it (#77): a change made meanwhile by someone else is never overwritten. */
    seen: z.iso.datetime({ offset: true }).optional(),
    over_limit,
  })
  .strict()
  .refine((change) => Object.keys(change).some((key) => key !== 'seen' && key !== 'over_limit'))

/** Body of POST /api/manager/bookings/[id]/move. */
export const bookingMoveSchema = z
  .object({
    date: z.iso.date(),
    /** On the Ljubljana clock */
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    /** Only for Undo: the length it had. Left out, it keeps its length. */
    minutes: z.number().int().min(1).max(MAX_MINUTES).optional(),
    /** The start staff saw, so nobody moves a booking that someone else has just moved. */
    moved_from: z.iso.datetime({ offset: true }),
    over_limit,
    on_closed_date: z.boolean().default(false),
    tell_guest: z.boolean().default(false),
    message: text(GUEST_MESSAGE_MAX).default(null),
  })
  .strict()

/** Body of POST /api/manager/bookings/[id]/status. */
export const bookingActionSchema = z
  .object({
    action: z.enum(BOOKING_ACTIONS),
    over_limit,
    /** Only for cancel: email the guest, with a message from staff. Confirm and decline always tell the guest. */
    tell_guest: z.boolean().default(false),
    message: text(GUEST_MESSAGE_MAX).default(null),
  })
  .strict()
