import { describe, expect, it } from 'vitest'
import { bookingCreateSchema } from '@/schemas/manager/bookings'
import { splitName } from '@/services/manager/bookings/new-guest'
import { clock } from './day'
import { draftBody, draftProblem, draggedDraft, endAt, hasContent, LENGTHS, lengthOf, minutesOf, newDraft, nudged, startAt, withEmail, withGuest } from './draft'

const draft = newDraft('2026-12-10', 19 * 60)
const times = (d: { start: number; minutes: number }) => `${clock(d.start)}–${clock(d.start + d.minutes)}`

describe('a new booking', () => {
  it('starts with 2 guests for 2 hours, by phone, without a confirmation', () => {
    expect(draft).toMatchObject({ guests: 2, minutes: 120, source: 'phone', confirm: false, area: null, language: 'sl' })
    expect(times(draft)).toBe('19:00–21:00')
    expect(times(newDraft('2026-12-10', 23 * 60 + 45))).toBe('23:29–23:59')
  })

  it('needs a name, 1 to 60 guests and a valid email if there is one', () => {
    expect(draftProblem(draft)).toBe('Type the guest’s name.')
    expect(draftProblem({ ...draft, name: 'Ana' })).toBeNull()
    expect(draftProblem({ ...draft, name: 'Ana', guests: 61 })).toBe('Guests: 1 to 60.')
    expect(draftProblem({ ...draft, name: 'Ana', guests: 0 })).toBe('Guests: 1 to 60.')
    expect(draftProblem({ ...draft, name: 'Ana', email: 'ana@' })).toBe('This email address is not valid.')
  })

  it('closes by itself only when nothing was typed', () => {
    expect(hasContent({ ...draft, guests: 6, start: 0 })).toBe(false)
    expect(hasContent({ ...draft, name: ' ' })).toBe(false)
    expect(hasContent({ ...draft, notes: 'window' })).toBe(true)
  })

  it('moves the start with the same length, and the end without moving the start', () => {
    expect(times(startAt(draft, 20 * 60))).toBe('20:00–22:00')
    expect(times(startAt(draft, 23 * 60))).toBe('23:00–23:59')
    expect(times(endAt(draft, 22 * 60 + 15))).toBe('19:00–22:15')
    expect(times(endAt(draft, 19 * 60 + 10))).toBe('19:00–19:30')
    expect(times(endAt(draft, 4 * 60))).toBe('19:00–19:30')
    expect(times(endAt(draft, 24 * 60))).toBe('19:00–23:59')
    expect(times(lengthOf(draft, 600))).toBe('19:00–23:59')
    expect(times(lengthOf(newDraft('2026-12-10', 12 * 60), 600))).toBe('12:00–20:00')
    expect(LENGTHS[0]).toBe(30)
    expect(LENGTHS.at(-1)).toBe(480)
  })

  it('reads typed times', () => {
    expect(minutesOf('19:30')).toBe(1170)
    expect(minutesOf('24:00')).toBeNull()
    expect(minutesOf('')).toBeNull()
  })

  it('turns the confirmation on with every valid email, and off without one', () => {
    expect(withEmail(draft, 'ana@x.si').confirm).toBe(true)
    expect(withEmail({ ...draft, confirm: true }, 'ana@').confirm).toBe(false)
    expect(withGuest(draft, { name: 'Ana Novak', email: 'ana@x.si', phone: '041', language: 'de' })).toMatchObject({ name: 'Ana Novak', phone: '041', language: 'de', confirm: true })
    expect(withGuest(draft, { name: 'Bor', email: null, phone: null, language: 'xx' })).toMatchObject({ email: '', language: 'sl', confirm: false })
  })

  it('sends what the server accepts', () => {
    const body = draftBody({ ...withEmail(draft, ' ANA@x.si '), name: ' Ana Novak ', notes: ' ', allergies: 'Nuts', confirm: true })
    expect(body).toMatchObject({ start: '19:00', minutes: 120, guest: { name: 'Ana Novak', email: 'ANA@x.si', phone: null }, notes: null, allergy_note: 'Nuts', send_confirmation: true })
    const parsed = bookingCreateSchema.parse(body)
    expect(parsed.guest?.email).toBe('ana@x.si')
    expect(draftBody({ ...draft, name: 'Bor', email: 'bor@', confirm: true }).send_confirmation).toBe(false)
  })
})

describe('the draft bar', () => {
  const range = { from: 16 * 60, to: 23 * 60 }
  const at = (d: { start: number; minutes: number }) => times(d)

  it('moves with its length, in steps of 15 minutes, inside the hours shown', () => {
    expect(at(draggedDraft(draft, 'move', 37, range))).toBe('19:30–21:30')
    expect(at(draggedDraft(draft, 'move', 7, range))).toBe('19:00–21:00')
    expect(at(draggedDraft(draft, 'move', -600, range))).toBe('16:00–18:00')
    expect(at(draggedDraft(draft, 'move', 600, range))).toBe('21:00–23:00')
  })

  it('the left grip keeps the end, the right grip the start; 30 minutes to 8 hours', () => {
    expect(at(draggedDraft(draft, 'start', -45, range))).toBe('18:15–21:00')
    expect(at(draggedDraft(draft, 'start', 200, range))).toBe('20:30–21:00')
    expect(at(draggedDraft(draft, 'start', -600, range))).toBe('16:00–21:00')
    expect(at(draggedDraft(draft, 'start', -600, { from: 6 * 60, to: 24 * 60 }))).toBe('13:00–21:00')
    expect(at(draggedDraft(draft, 'end', 50, range))).toBe('19:00–21:45')
    expect(at(draggedDraft(draft, 'end', -200, range))).toBe('19:00–19:30')
    expect(at(draggedDraft(draft, 'end', 600, range))).toBe('19:00–23:00')
    expect(at(draggedDraft(draft, 'end', 600, { from: 6 * 60, to: 24 * 60 }))).toBe('19:00–23:59')
  })

  it('moves and changes length by keyboard', () => {
    expect(at(nudged(draft, 'ArrowRight', false))).toBe('19:15–21:15')
    expect(at(nudged(draft, 'ArrowLeft', false))).toBe('18:45–20:45')
    expect(at(nudged(draft, 'ArrowLeft', true))).toBe('19:00–20:45')
    expect(at(nudged(draft, 'ArrowRight', true))).toBe('19:00–21:15')
    expect(at(nudged({ ...draft, minutes: 30 }, 'ArrowLeft', true))).toBe('19:00–19:30')
  })
})

it('splits a name at the first space', () => {
  expect(splitName('Ana Marija Novak')).toEqual({ first_name: 'Ana', last_name: 'Marija Novak' })
  expect(splitName('  Cher ')).toEqual({ first_name: 'Cher', last_name: '' })
})
