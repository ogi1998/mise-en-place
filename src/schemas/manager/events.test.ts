import { expect, it } from 'vitest'
import { eventSchema } from './events'

it.each([
  ['19:00', '23:00', true],
  ['19:00', '01:00', true],
  ['22:00', '06:00', true],
  ['13:45', '10:15', false],
  ['19:00', '06:15', false],
  ['19:00', '19:00', false],
  ['05:00', '05:00', false],
])('event from %s to %s: %s', (time_start, time_end, valid) => {
  const result = eventSchema.safeParse({ name: 'x', date: '2026-12-31', time_start, time_end, capacity: null, is_public: true, locked_area_ids: [] })
  expect(result.success).toBe(valid)
})
