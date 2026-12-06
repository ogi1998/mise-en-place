import { getApiManager } from '@/lib/manager-api'
import { bookingCreateSchema } from '@/schemas/manager/bookings'
import { NextRequest, NextResponse } from 'next/server'

export async function POST(request: NextRequest) {
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bookingCreateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid booking data' }, { status: 400 })
  }
  const { date, start_time, end_time, party_size, table_id, area_id, guest_id, notes } = parsed.data

  const { data: booking, error } = await supabase
    .from('bookings')
    // booking_number comes from the database, the same counter online bookings use (R-… references: #62).
    .insert({
      restaurant_id: restaurantId,
      service_area_id: area_id,
      guest_id,
      status: 'confirmed',
      source: 'manual',
      party_size,
      booking_date: date,
      start_time,
      end_time,
      notes: notes || null,
      is_delayed: false,
    })
    .select('id')
    .single()

  if (error) {
    console.error('[manager/bookings POST] insert failed:', error)
    return NextResponse.json({ error: 'Failed to create booking' }, { status: 500 })
  }

  if (table_id) {
    await supabase.from('booking_tables').insert({
      booking_id: booking.id,
      table_id,
      restaurant_id: restaurantId,
    })
  }

  return NextResponse.json({ id: booking.id })
}
