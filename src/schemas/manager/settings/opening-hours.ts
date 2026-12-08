import { z } from 'zod'
import { hoursError, LAST_BOOKING, MAX_SERVICES, SERVICE_TIMES, SLOT_INTERVALS } from '@/lib/opening-hours'

// 2024 had a 29 February.
const monthDay = z.string().regex(/^\d\d-\d\d$/).refine((day) => z.iso.date().safeParse(`2024-${day}`).success)
const time = z.string().refine((value) => SERVICE_TIMES.includes(value))

const services = z
  .array(z.object({ from: time, to: time, last: z.number().refine((minutes) => LAST_BOOKING.includes(minutes)) }).strict())
  .max(MAX_SERVICES)
  .transform((list) => [...list].sort((a, b) => a.from.localeCompare(b.from)))

/** Body of PUT /api/manager/opening-hours. */
export const openingHoursSchema = z
  .object({
    summer_from: monthDay,
    summer_to: monthDay,
    slot_interval: z.number().refine((minutes) => SLOT_INTERVALS.includes(minutes)),
    summer: z.array(services).length(7),
    rest: z.array(services).length(7),
    holidays: z
      .array(z.object({ on: z.union([monthDay, z.enum(['easter', 'easter-monday'])]), name: z.string().trim().min(1).max(60), services }).strict())
      .max(60),
  })
  .strict()
  .superRefine((hours, context) => {
    const message = hoursError(hours)
    if (message) context.addIssue({ code: 'custom', message })
  })
