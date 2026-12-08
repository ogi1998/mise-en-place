import { expect, it } from 'vitest'
import { instantAtMinutes } from '@/lib/dates'
import { closesTables, eventMinutes } from './times'

it.each([
  ['18:00:00', '22:30:00', { startMin: 1080, endMin: 1350 }],
  ['19:00', '01:00', { startMin: 1140, endMin: 1500 }],
  ['19:00', '00:00', { startMin: 1140, endMin: 1440 }],
  [null, '22:00', null],
])('event from %s to %s', (start, end, minutes) => expect(eventMinutes(start, end)).toEqual(minutes))

it.each([
  ['dinner', '12:00', false], // 12:00-14:00, the event starts at 19:00
  ['dinner', '17:00', false], // ends exactly when it starts
  ['dinner', '17:15', true],
  ['dinner', '23:00', true],
  ['day', '12:00', true],
])('a %s event closes a table at %s: %s', (span, slot, closed) => {
  const [hours, minutes] = slot.split(':').map(Number)
  expect(closesTables({ span, startMin: 1140, endMin: 1500 }, hours * 60 + minutes, hours * 60 + minutes + 120)).toBe(closed)
})

it('an end after midnight is on the next day', () => {
  expect(instantAtMinutes('2026-12-31', 1500).toISOString()).toBe('2027-01-01T00:00:00.000Z')
})
