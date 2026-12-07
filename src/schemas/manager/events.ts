import { z } from 'zod'

/** Events may run past midnight (19:00–01:00), but only until this time; a later end before the start is a typo. */
const LATEST_NEXT_DAY_END = '06:00'

export const endsNextDay = (start: string, end: string) => end < start && end <= LATEST_NEXT_DAY_END

export const eventSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  date: z.string().min(1, 'Date is required'),
  time_start: z.string().min(1, 'Start time is required'),
  time_end: z.string().min(1, 'End time is required'),
  capacity: z.number().int('Use a whole number').min(1, 'At least 1').max(10_000, 'At most 10,000').nullable(),
  is_public: z.boolean(),
  locked_area_ids: z.array(z.string()),
}).refine(({ time_start, time_end }) => time_end > time_start || endsNextDay(time_start, time_end), {
  path: ['time_end'],
  message: 'Must be after the start, or by 06:00 the next day',
})

export type EventFormData = z.infer<typeof eventSchema>
