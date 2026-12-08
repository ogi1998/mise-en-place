import { describe, expect, it } from 'vitest'
import { bookingView, isBookingToken } from './booking-view'

const START = '2026-12-11T18:00:00Z' // 19:00 in Ljubljana
const view = (status: string, now: string, erased_at: string | null = null, extra = {}) => bookingView({ status, start_time: START, erased_at, payment_due_at: null, cancellation_reason: null, ...extra }, new Date(now))

describe('private link', () => {
  it('a guest can cancel until the booking starts', () => {
    expect(view('requested', '2026-12-08T10:00:00Z')).toEqual({ state: 'requested', canCancel: true })
    expect(view('confirmed', '2026-12-11T17:59:00Z')).toEqual({ state: 'confirmed', canCancel: true })
    expect(view('confirmed', '2026-12-11T18:00:00Z')).toEqual({ state: 'confirmed', canCancel: false })
    expect(view('seated', '2026-12-11T17:50:00Z')).toEqual({ state: 'confirmed', canCancel: false })
  })
  it('waits for the payment until the last moment', () => {
    const due = { payment_due_at: '2026-12-10T23:00:00Z' }
    expect(view('awaiting_payment', '2026-12-10T22:59:00Z', null, due)).toEqual({ state: 'awaiting_payment', canCancel: true })
    expect(view('awaiting_payment', '2026-12-10T23:00:00Z', null, due)).toEqual({ state: 'unpaid', canCancel: false })
    expect(view('cancelled', '2026-12-10T23:10:00Z', null, { ...due, cancellation_reason: 'Not paid in time' })?.state).toBe('unpaid')
    expect(view('confirmed', '2026-12-11T10:00:00Z', null, due)?.state).toBe('confirmed')
  })
  it('says when it is off', () => {
    expect(view('cancelled', '2026-12-08T10:00:00Z')).toEqual({ state: 'cancelled', canCancel: false })
    expect(view('declined', '2026-12-08T10:00:00Z')).toEqual({ state: 'declined', canCancel: false })
  })
  it('is over the day after, in Ljubljana, and never says no-show', () => {
    expect(view('confirmed', '2026-12-11T22:59:00Z')?.state).toBe('confirmed')
    expect(view('confirmed', '2026-12-11T23:00:00Z')?.state).toBe('over')
    expect(view('requested', '2026-12-12T10:00:00Z')?.state).toBe('over')
    expect(view('no_show', '2026-12-11T19:00:00Z')?.state).toBe('over')
  })
  it('shows nothing after 30 days or when the guest was erased', () => {
    expect(view('confirmed', '2027-01-10T18:00:00Z')?.state).toBe('over')
    expect(view('confirmed', '2027-01-10T18:00:01Z')).toBeNull()
    expect(view('cancelled', '2026-12-08T10:00:00Z', '2026-12-08T09:00:00Z')).toBeNull()
  })
  it('knows its tokens', () => expect([isBookingToken('a'.repeat(64)), isBookingToken('a'.repeat(63)), isBookingToken(`${'a'.repeat(63)}'`)]).toEqual([true, false, false]))
})
