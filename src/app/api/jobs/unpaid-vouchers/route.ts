import { after } from 'next/server'
import { NOT_PAID } from '@/lib/bookings'
import { notifyVoucherUnpaid } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/**
 * Called by the database job after it cancelled voucher orders nobody paid, because the database can't send emails.
 * Public on purpose, like unpaid-bookings: no input, no answer, and what it handled is marked, so nothing is sent twice.
 */
export async function POST() {
  const { data, error } = await createAdminSupabaseClient()
    .from('vouchers')
    .update({ expiry_handled_at: new Date().toISOString() })
    .eq('status', 'void')
    .eq('void_reason', NOT_PAID)
    .is('expiry_handled_at', null)
    .select('id')
  if (error) {
    console.error('[jobs/unpaid-vouchers]', error)
    return new Response(null, { status: 500 })
  }
  after(async () => {
    for (const { id } of data) await notifyVoucherUnpaid(id)
  })
  return new Response(null, { status: 204 })
}
