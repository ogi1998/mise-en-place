import { describe, expect, it } from 'vitest'
import { bookingChangeSchema } from './bookings'

describe('a change to a booking (#77)', () => {
  it('takes updated_at as the database writes it', () => {
    const parsed = bookingChangeSchema.safeParse({ notes: 'Window', seen: '2026-12-09T10:11:12.123456+00:00' })
    expect(parsed.success).toBe(true)
  })

  it('takes guests, length and the typed guest', () => {
    expect(bookingChangeSchema.parse({ party_size: 6, over_limit: true })).toEqual({ party_size: 6, over_limit: true })
    expect(bookingChangeSchema.safeParse({ minutes: 150 }).success).toBe(true)
    expect(bookingChangeSchema.parse({ guest: { name: 'Ana Novak', email: 'Ana@Example.com', phone: '' } }).guest).toEqual({ name: 'Ana Novak', email: 'ana@example.com', phone: null })
  })

  it('needs something to change', () => {
    expect(bookingChangeSchema.safeParse({ seen: '2026-12-09T10:11:12+00:00' }).success).toBe(false)
    expect(bookingChangeSchema.safeParse({ over_limit: true }).success).toBe(false)
  })

  it('refuses what is out of range or unknown', () => {
    expect(bookingChangeSchema.safeParse({ party_size: 0 }).success).toBe(false)
    expect(bookingChangeSchema.safeParse({ minutes: 20 }).success).toBe(false)
    expect(bookingChangeSchema.safeParse({ guest: { name: '', email: null, phone: null } }).success).toBe(false)
    expect(bookingChangeSchema.safeParse({ status: 'seated' }).success).toBe(false)
  })
})
