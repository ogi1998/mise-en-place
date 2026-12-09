import { z } from 'zod'
import { AREA_WISHES, BOOKING_ACTIONS, MAX_MINUTES, MIN_MINUTES, STANDARD_MINUTES, TABLE_NOTE_MAX } from '@/lib/bookings'

const text = (max: number) => z.string().trim().max(max).nullable().transform((value) => value || null)

/** What staff can write to the guest when they cancel. */
export const GUEST_MESSAGE_MAX = 500

/** "Add anyway": staff saw that the day is full. */
const over_limit = z.boolean().default(false)

const fields = {
  notes: text(1000),
  table_note: text(TABLE_NOTE_MAX),
  area_wish: z.enum(AREA_WISHES).nullable(),
}

/** Body of POST /api/manager/bookings. */
export const bookingCreateSchema = z
  .object({
    date: z.iso.date(),
    /** On the Ljubljana clock */
    start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    minutes: z.number().int().min(MIN_MINUTES).max(MAX_MINUTES).default(STANDARD_MINUTES),
    party_size: z.number().int().min(1).max(500),
    guest_id: z.guid().nullable(),
    over_limit,
    /** "Add anyway": staff saw that the restaurant is closed. */
    on_closed_date: z.boolean().default(false),
    /** Email the guest that the table is booked. */
    send_confirmation: z.boolean().default(false),
    ...fields,
  })
  .strict()

/** Body of PATCH /api/manager/bookings/[id]: only what changes. The status has its own route. */
export const bookingChangeSchema = z
  .object({ ...fields, internal_notes: text(5000), is_delayed: z.boolean(), spend_amount: z.number().min(0).max(1_000_000).nullable() })
  .partial()
  .strict()
  .refine((change) => Object.keys(change).length > 0)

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
