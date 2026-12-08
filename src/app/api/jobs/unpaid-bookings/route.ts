import { after } from 'next/server'
import { NOT_PAID } from '@/lib/bookings'
import { notifyBookingUnpaid } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/**
 * Called by the database job after it cancelled bookings whose package wasn't paid, because the database can't send emails.
 * Public on purpose, like expired-holds: no input, no answer, and what it handled is marked, so nothing is sent twice.
 */
export async function POST() {
  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .update({ expiry_handled_at: new Date().toISOString() })
    .eq('status', 'cancelled')
    .eq('cancellation_reason', NOT_PAID)
    .is('expiry_handled_at', null)
    .select('id')
  if (error) {
    console.error('[jobs/unpaid-bookings]', error)
    return new Response(null, { status: 500 })
  }
  after(async () => {
    for (const { id } of data) await notifyBookingUnpaid(id)
  })
  return new Response(null, { status: 204 })
}
