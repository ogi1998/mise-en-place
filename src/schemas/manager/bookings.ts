import { z } from 'zod'

/** Body of POST /api/manager/bookings. */
export const bookingCreateSchema = z
  .object({
    date: z.iso.date(),
    // The offset is required: without it the database would read the time as UTC, not Ljubljana time.
    start_time: z.iso.datetime({ offset: true }),
    end_time: z.iso.datetime({ offset: true }),
    party_size: z.number().int().positive(),
    table_id: z.guid().nullable(),
    area_id: z.guid(),
    guest_id: z.guid().nullable(),
    notes: z.string().nullable(),
  })
  .strict()
