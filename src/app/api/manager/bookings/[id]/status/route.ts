import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { bookingActions, DAY_FULL, statusAfter, type BookingState } from '@/lib/bookings'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingActionSchema } from '@/schemas/manager/bookings'
import { dayFullResponse } from '@/services/manager/bookings/day-full'
import { BOOKING_CHANGE_COLUMNS } from '@/services/manager/bookings/types'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const CHANGED = 'This is not possible any more; someone has changed the booking. Reload the page to see it.'

/** Confirm, decline, seat, no-show, cancel or undo. Tells the guest nothing; the messages come with #68, and Undo never sends one. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bookingActionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const { action, over_limit } = parsed.data

  const { data } = z.guid().safeParse(id).success
    ? await supabase.from('bookings').select('status, previous_status, start_time, booking_date, party_size').eq('id', id).eq('restaurant_id', restaurantId).maybeSingle()
    : { data: null }
  if (!data) return refuse('This booking no longer exists.', 404)
  const booking = data as BookingState & { booking_date: string; party_size: number }

  const status = statusAfter(action, booking)
  if (!status || !bookingActions(booking).includes(action)) return refuse(CHANGED, 409)

  // Only if it is still as we checked it: two people may answer the same request.
  const { data: changed, error } = await createAdminSupabaseClient()
    .from('bookings')
    .update({ status, ...(over_limit && { over_limit }), updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    .eq('status', booking.status)
    .select(BOOKING_CHANGE_COLUMNS)
    .maybeSingle()
  // Undo, and others took the places in the meantime.
  if (error?.message.includes(DAY_FULL)) return dayFullResponse(supabase, restaurantId, booking.booking_date, booking.party_size)
  if (error && !error.message.includes('booking_status_not_allowed')) {
    console.error('[manager/bookings status]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  return changed ? NextResponse.json(changed) : refuse(CHANGED, 409)
}
