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

/** How long after adding a booking Undo can still remove it. */
const UNDO_ADD_MINUTES = 15

/**
 * Undo of "added" (#76): removes a booking staff have just added by mistake, and the guest row it brought along. Its number
 * is skipped. Answers `told` when the guest already got the confirmation.
 */
export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  if (!z.guid().safeParse(id).success) return refuse('This booking no longer exists.', 404)

  const admin = createAdminSupabaseClient()
  const since = new Date(Date.now() - UNDO_ADD_MINUTES * 60_000).toISOString()
  const { data: booking } = await admin.from('bookings').select('id, guest_id, source').eq('id', id).eq('restaurant_id', manager.restaurantId).maybeSingle()
  if (!booking) return refuse('This booking no longer exists.', 404)
  const { data: recent } = await admin.from('bookings').select('id').eq('id', id).neq('source', 'online').gte('created_at', since).is('erased_at', null).maybeSingle()
  if (!recent) return refuse('This booking can no longer be removed. Cancel it instead.', 409)

  const { data: sent } = await admin.from('messages').select('id').eq('booking_id', id).eq('audience', 'guest').eq('status', 'sent').limit(1)
  const { error } = await admin.from('bookings').delete().eq('id', id)
  if (error) {
    console.error('[manager/bookings DELETE]', error)
    return refuse('Not removed. Please try again.', 500)
  }

  // Only a guest row that came with this booking: no login, nothing else, and just as new.
  if (booking.guest_id) {
    const { count } = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('guest_id', booking.guest_id)
    if (count === 0) {
      // Refused (and kept) when a voucher or signup points to it.
      await admin.from('guests').delete().eq('id', booking.guest_id).is('auth_user_id', null).gte('created_at', since)
    }
  }
  return NextResponse.json({ told: (sent?.length ?? 0) > 0 })
}
