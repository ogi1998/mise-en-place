import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { isFieldEnabled } from '@/lib/modules'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingChangeSchema } from '@/schemas/manager/bookings'
import { BOOKING_CHANGE_COLUMNS } from '@/services/manager/bookings/types'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Notes, table, area wish and delay of a booking. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { restaurantId } = manager

  const parsed = bookingChangeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || (parsed.data.spend_amount !== undefined && !isFieldEnabled({ id: restaurantId }, 'loyalty_and_spend'))) {
    return refuse('Some of the details are not valid.', 400)
  }
  if (!z.guid().safeParse(id).success) return refuse('This booking no longer exists.', 404)

  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    .select(BOOKING_CHANGE_COLUMNS)
    .maybeSingle()
  if (error) {
    console.error('[manager/bookings PATCH]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  return data ? NextResponse.json(data) : refuse('This booking no longer exists.', 404)
}
