import { describe, expect, it } from 'vitest'
import type { BookingStatus } from '@/types/database'
import { bookingActions, bookingTimes, clampLimit, dayFill, guestsOf, isAtTable, readLimit, statusAfter } from './bookings'

const NOW = new Date('2026-12-10T20:00:00Z')
const actions = (status: BookingStatus, previous_status: BookingStatus | null = null, start_time = '2026-12-10T18:00:00Z') => bookingActions({ status, previous_status, start_time }, NOW)

describe('what staff may do', () => {
  it('follows the spec', () => {
    expect(actions('requested')).toEqual(['confirm', 'decline', 'seat', 'no_show', 'cancel'])
    expect(actions('confirmed')).toEqual(['seat', 'no_show', 'cancel'])
    expect(actions('seated')).toEqual(['cancel'])
    expect(actions('seated', 'confirmed')).toEqual(['undo', 'cancel'])
    expect(actions('declined')).toEqual([])
  })
  it('undoes a no-show or cancellation until the end of the day in Ljubljana', () => {
    expect(actions('no_show', 'confirmed')).toEqual(['undo'])
    expect(actions('cancelled', 'seated', '2026-12-24T18:00:00Z')).toEqual(['undo'])
    expect(actions('cancelled', 'confirmed', '2026-12-09T18:00:00Z')).toEqual([])
    // 23:30 UTC is already the next day there.
    expect(bookingActions({ status: 'no_show', previous_status: 'confirmed', start_time: '2026-12-10T18:00:00Z' }, new Date('2026-12-10T23:30:00Z'))).toEqual([])
  })
  it('has nothing to undo for bookings from before #62', () => expect(actions('cancelled')).toEqual([]))
  it('undo goes back to the status before', () => {
    expect(statusAfter('undo', { previous_status: 'seated', package_cents: null, paid_at: null })).toBe('seated')
    expect(statusAfter('seat', { previous_status: null, package_cents: null, paid_at: null })).toBe('seated')
  })
  it('a package is paid before the booking is confirmed', () => {
    const booking = { previous_status: null, package_cents: 18000, paid_at: null }
    expect(statusAfter('confirm', booking)).toBe('awaiting_payment')
    expect(statusAfter('confirm', { ...booking, package_cents: null })).toBe('confirmed')
    expect(statusAfter('mark_paid', booking)).toBe('confirmed')
    expect(actions('awaiting_payment')).toEqual(['mark_paid', 'seat', 'no_show', 'cancel'])
  })
})

describe('times', () => {
  it('are Ljubljana times', () => expect(bookingTimes('2026-12-10', 19 * 60, 120)).toEqual({ start_time: '2026-12-10T18:00:00.000Z', end_time: '2026-12-10T20:00:00.000Z' }))
  it('end at 23:59 at the latest', () => expect(bookingTimes('2026-12-10', 22 * 60 + 30, 120)?.end_time).toBe('2026-12-10T22:59:00.000Z'))
  it('leave at least 30 minutes', () => {
    expect(bookingTimes('2026-12-10', 23 * 60 + 29, 120)?.end_time).toBe('2026-12-10T22:59:00.000Z')
    expect(bookingTimes('2026-12-10', 23 * 60 + 30, 30)).toBeNull()
  })
})

describe('guest limit', () => {
  it.each([['60', 60], [' 120 ', 120], ['0', 0], ['999', 500], ['', null], ['-5', null], ['12.5', null], ['1e2', null], ['ten', null]])('reads %j as %s', (text, limit) => {
    expect(readLimit(text, 0)).toBe(limit)
  })
  it('the standard is at least 1', () => {
    expect(readLimit('0', 1)).toBe(1)
    expect(clampLimit(5 - 10, 1)).toBe(1)
    expect(clampLimit(495 + 10, 1)).toBe(500)
  })
  it('counts only guests who hold a place', () => {
    expect(guestsOf(['requested', 'awaiting_payment', 'confirmed', 'seated', 'no_show', 'cancelled', 'declined'].map((status, i) => ({ status, party_size: 10 ** i })))).toBe(1111)
  })
  it.each([[50, 60, 'ok', 0], [51, 60, 'wait', 0], [59, 60, 'wait', 0], [60, 60, 'risk', 0], [64, 60, 'risk', 4], [0, 0, 'risk', 0]])('%i of %i is %s', (guests, limit, tone, over) => {
    expect(dayFill(guests, limit)).toEqual({ tone, over })
  })
})

it('matches a table only by its whole name', () => {
  expect(isAtTable({ table_note: ' t1 ' }, { name: 'T1' })).toBe(true)
  expect(isAtTable({ table_note: 'T1' }, { name: 'T10' })).toBe(false)
  expect(isAtTable({ table_note: 'T1, T2' }, { name: 'T1' })).toBe(false)
  expect(isAtTable({ table_note: null }, { name: '' })).toBe(false)
})
