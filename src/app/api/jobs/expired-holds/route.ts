import { after } from 'next/server'
import { notifyPlaceFree } from '@/lib/messages/event-notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/**
 * Called by the database job after unpaid holds expired, because the database can't send emails. Public on purpose: it
 * takes no input, tells nothing, and marks what it handles, so calling it again (or by a stranger) sends nothing twice.
 */
export async function POST() {
  const { data, error } = await createAdminSupabaseClient()
    .from('event_signups')
    .update({ expiry_handled_at: new Date().toISOString() })
    .eq('state', 'expired')
    .is('expiry_handled_at', null)
    .select('event_id, places')
  if (error) {
    console.error('[jobs/expired-holds]', error)
    return new Response(null, { status: 500 })
  }

  const freed = new Map<string, number>()
  for (const { event_id, places } of data) freed.set(event_id, (freed.get(event_id) ?? 0) + places)
  after(async () => {
    for (const [eventId, places] of freed) await notifyPlaceFree(eventId, places)
  })
  return new Response(null, { status: 204 })
}
