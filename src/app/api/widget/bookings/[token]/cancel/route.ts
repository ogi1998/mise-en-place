import { after, NextRequest, NextResponse } from 'next/server'
import { CANCELLED_BY_GUEST } from '@/lib/bookings'
import { notifyGuestCancelled } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { GUEST_CAN_CANCEL, isBookingToken } from '@/services/guest/table/booking-view'

/** The guest cancels with their private link. 409: not possible any more, the page loads the booking again. */
export async function POST(_: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!isBookingToken(token)) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const now = new Date().toISOString()
  // All conditions in one update, so staff answering at the same moment can't be overwritten.
  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .update({ status: 'cancelled', cancellation_reason: CANCELLED_BY_GUEST, updated_at: now })
    .eq('access_token', token)
    .in('status', GUEST_CAN_CANCEL)
    .gt('start_time', now)
    .is('erased_at', null)
    .select('id')
    .maybeSingle()
  if (error) {
    console.error('[widget/bookings cancel]', error.message)
    return NextResponse.json({ error: 'Not cancelled' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: 'Not possible any more' }, { status: 409 })

  after(() => notifyGuestCancelled(data.id))
  return NextResponse.json({ cancelled: true })
}
