import { NextRequest, NextResponse } from 'next/server'
import { bookingTimes, DAY_FULL } from '@/lib/bookings'
import { getApiManager } from '@/lib/manager-api'
import { DAY_CLOSED } from '@/lib/opening-hours'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingCreateSchema } from '@/schemas/manager/bookings'
import { dayFullResponse } from '@/services/manager/bookings/day-full'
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
  const { date, start, minutes, area_id, on_closed_date, ...booking } = parsed.data

  const times = bookingTimes(date, timeToMinutes(start), minutes)
  if (!times) return refuse('Bookings last at least 30 minutes and end by 23:59. Please choose an earlier start.', 400)

  // The server's key below can write anything, so both must be this restaurant's. The manager reads only their own guests.
  const [area, guest] = await Promise.all([
    supabase.from('service_areas').select('id').eq('id', area_id).eq('restaurant_id', restaurantId).maybeSingle(),
    booking.guest_id ? supabase.from('guests').select('id').eq('id', booking.guest_id).maybeSingle() : null,
  ])
  if (!area.data) return refuse('This area no longer exists.', 400)
  if (guest && !guest.data) return refuse('This guest no longer exists.', 400)

  // Only closed dates ask. Staff book at any time on other days, also when the opening hours say closed.
  if (!on_closed_date) {
    const day = await getDayHours(supabase, restaurantId, date)
    if (day?.source === 'closed_date') {
      return NextResponse.json({ error: `The restaurant is closed on this day${day.label ? `: ${day.label}` : ''}.`, code: DAY_CLOSED }, { status: 409 })
    }
  }

  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .insert({ ...booking, ...times, restaurant_id: restaurantId, service_area_id: area_id, booking_date: date, status: 'confirmed', source: 'manual' })
    .select('id, booking_number')
    .single()
  if (error?.message.includes(DAY_FULL)) return dayFullResponse(supabase, restaurantId, date, booking.party_size)
  if (error) {
    console.error('[manager/bookings POST]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  return NextResponse.json(data, { status: 201 })
}
