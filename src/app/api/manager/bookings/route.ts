import { NextRequest, NextResponse } from 'next/server'
import { bookingTimes, DAY_FULL } from '@/lib/bookings'
import { getApiManager } from '@/lib/manager-api'
import { DAY_CLOSED } from '@/lib/opening-hours'
import { notifyBookingAnswer } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingCreateSchema } from '@/schemas/manager/bookings'
import { dayFullResponse } from '@/services/manager/bookings/day-full'
import { guestFor } from '@/services/manager/bookings/new-guest'
import { getDayHours } from '@/services/opening-hours'
import { timeToMinutes } from '@/services/manager/timetable/utils'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** A booking added by staff. It starts Confirmed; the database gives it its number. */
export async function POST(request: NextRequest) {
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bookingCreateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const { date, start, minutes, on_closed_date, send_confirmation, guest, language, ...booking } = parsed.data

  const times = bookingTimes(date, timeToMinutes(start), minutes)
  if (!times) return refuse('Bookings last at least 30 minutes and end by 23:59. Please choose an earlier start.', 400)

  // The server's key below can write anything. The manager reads only their own guests.
  if (booking.guest_id) {
    const { data: guest } = await supabase.from('guests').select('id').eq('id', booking.guest_id).maybeSingle()
    if (!guest) return refuse('This guest no longer exists.', 400)
  }

  // Only closed dates ask. Staff book at any time on other days, also when the opening hours say closed.
  if (!on_closed_date) {
    const day = await getDayHours(supabase, restaurantId, date)
    if (day?.source === 'closed_date') {
      return NextResponse.json({ error: `The restaurant is closed on this day${day.label ? `: ${day.label}` : ''}.`, code: DAY_CLOSED }, { status: 409 })
    }
  }

  // Emails go out in the language staff chose, else in the one of the guest's last booking here.
  const { data: last } = booking.guest_id && !language
    ? await supabase.from('bookings').select('language').eq('restaurant_id', restaurantId).eq('guest_id', booking.guest_id).order('created_at', { ascending: false }).limit(1).maybeSingle()
    : { data: null }

  const admin = createAdminSupabaseClient()
  const found = guest ? await guestFor(admin, guest) : null
  if (guest && !found) return refuse('Not saved. Please try again.', 500)

  const { data, error } = await admin
    .from('bookings')
    .insert({
      ...booking, ...times, ...(found && { guest_id: found.id }), restaurant_id: restaurantId, booking_date: date, status: 'confirmed',
      ...(language ? { language } : last && { language: last.language }),
    })
    .select('id, booking_number, start_time')
    .single()
  if (error && found?.created) await admin.from('guests').delete().eq('id', found.id)
  if (error?.message.includes(DAY_FULL)) return dayFullResponse(supabase, restaurantId, date, booking.party_size)
  if (error) {
    console.error('[manager/bookings POST]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  const informed = send_confirmation ? await notifyBookingAnswer(data.id, 'booking_confirmed') : undefined
  return NextResponse.json({ ...data, informed }, { status: 201 })
}
