import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { bookingTimes, DAY_FULL, PACKAGE_FULL } from '@/lib/bookings'
import { getApiManager } from '@/lib/manager-api'
import { notifyBookingMoved } from '@/lib/messages/notify'
import { DAY_CLOSED } from '@/lib/opening-hours'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingMoveSchema } from '@/schemas/manager/bookings'
import { dayFullResponse } from '@/services/manager/bookings/day-full'
import { BOOKING_CHANGE_COLUMNS } from '@/services/manager/bookings/types'
import { timeToMinutes } from '@/services/manager/timetable/utils'
import { getDayHours } from '@/services/opening-hours'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const CHANGED = 'This is not possible any more; someone has changed the booking. Reload the page to see it.'

/**
 * Another time or day. The booking keeps its length. Staff choose whether the guest gets an email; Undo is a move back
 * without one. Another day checks the guest limit and closed dates again, and staff may go over both.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bookingMoveSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const { date, start, minutes, moved_from, over_limit, on_closed_date, tell_guest, message } = parsed.data

  const { data: booking } = z.guid().safeParse(id).success
    ? await supabase.from('bookings').select('status, booking_date, start_time, end_time, party_size, payment_due_at').eq('id', id).eq('restaurant_id', restaurantId).maybeSingle()
    : { data: null }
  if (!booking) return refuse('This booking no longer exists.', 404)
  if (Date.parse(booking.start_time) !== Date.parse(moved_from)) return refuse(CHANGED, 409)

  const length = (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000
  const times = bookingTimes(date, timeToMinutes(start), minutes ?? length)
  if (!times) return refuse('Bookings last at least 30 minutes and end by 23:59. Please choose an earlier start.', 400)

  if (date !== booking.booking_date && !on_closed_date) {
    const day = await getDayHours(supabase, restaurantId, date)
    if (day?.source === 'closed_date') {
      return NextResponse.json({ error: `The restaurant is closed on this day${day.label ? `: ${day.label}` : ''}.`, code: DAY_CLOSED }, { status: 409 })
    }
  }

  // Only if it is still where staff saw it, and in the same state.
  const { data: moved, error } = await createAdminSupabaseClient()
    .from('bookings')
    .update({
      ...times,
      booking_date: date,
      ...(over_limit && { over_limit }),
      // An unpaid package must be paid before the guests come.
      ...(booking.status === 'awaiting_payment' && booking.payment_due_at && Date.parse(booking.payment_due_at) > Date.parse(times.start_time) && { payment_due_at: times.start_time }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    .eq('status', booking.status)
    .eq('start_time', booking.start_time)
    .select(BOOKING_CHANGE_COLUMNS)
    .maybeSingle()
  if (error?.message.includes(DAY_FULL)) return dayFullResponse(supabase, restaurantId, date, booking.party_size)
  if (error?.message.includes(PACKAGE_FULL)) return refuse('There are not enough packages left on that day. You can raise the daily limit of the package in Events.', 409)
  if (error && !error.message.includes('booking_not_movable')) {
    console.error('[manager/bookings move]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  if (!moved) return refuse(CHANGED, 409)

  return NextResponse.json({ ...moved, ...(tell_guest && { informed: await notifyBookingMoved(id, booking.start_time, message) }) })
}
