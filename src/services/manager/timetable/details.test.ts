import { describe, expect, it } from 'vitest'
import { guestBody, guestChanged, guestProblem, lengthOfBooking, moveStart, placeOf, tableSuggestions, typedGuestOf } from './details'

const ana = { first_name: 'Ana', last_name: 'Marija Novak', email: 'ana@example.com', phone: '+386 41 123 456' }

describe('guest of a booking', () => {
  it('starts with what the booking says', () => {
    expect(typedGuestOf(ana)).toEqual({ name: 'Ana Marija Novak', email: 'ana@example.com', phone: '+386 41 123 456' })
    expect(typedGuestOf(null)).toEqual({ name: '', email: '', phone: '' })
  })

  it('sees a change only when something really changed', () => {
    expect(guestChanged(ana, { name: ' Ana  Marija Novak ', email: 'ANA@example.com', phone: '+386 41 123 456' })).toBe(false)
    expect(guestChanged(ana, { name: 'Ana Novak', email: 'ana@example.com', phone: '+386 41 123 456' })).toBe(true)
    expect(guestChanged(ana, { name: 'Ana Marija Novak', email: '', phone: '+386 41 123 456' })).toBe(true)
    expect(guestChanged(null, { name: '', email: '', phone: '' })).toBe(false)
  })

  it('needs a name and a valid email when there is one', () => {
    expect(guestProblem({ name: ' ', email: '', phone: '' })).toMatch(/name/)
    expect(guestProblem({ name: 'Ana', email: 'ana@', phone: '' })).toMatch(/email/)
    expect(guestProblem({ name: 'Ana', email: '', phone: '' })).toBeNull()
  })

  it('sends tidy values, and null for what is empty', () => {
    expect(guestBody({ name: ' Ana   Novak ', email: ' Ana@Example.com ', phone: ' ' })).toEqual({ name: 'Ana Novak', email: 'ana@example.com', phone: null })
  })
})

describe('time of a booking', () => {
  it('knows its length and place', () => {
    const booking = { start_time: '2026-12-10T18:00:00Z', end_time: '2026-12-10T20:30:00Z' }
    expect(lengthOfBooking(booking)).toBe(150)
    // 18:00 UTC is 19:00 in Ljubljana in winter.
    expect(placeOf(booking)).toEqual({ date: '2026-12-10', start: '19:00' })
  })

  it('moves in 5-minute steps', () => {
    expect(moveStart('19:07')).toBe('19:05')
    expect(moveStart('19:08')).toBe('19:10')
    expect(moveStart('23:59')).toBe('23:55')
    expect(moveStart('')).toBeNull()
  })
})

describe('table suggestions', () => {
  it('room codes first in their order, then other notes, each once', () => {
    expect(tableSuggestions(['R1', 'R2', 'T1'], ['t1', ' B10 ', null, 'B2', 'by the window', 'R2'])).toEqual(['R1', 'R2', 'T1', 'B2', 'B10', 'by the window'])
  })
})
