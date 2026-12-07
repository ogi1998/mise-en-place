import { after, NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { notifyEventCancelled } from '@/lib/messages/event-notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { getSignups } from '@/services/manager/events/signups'
import { eventStatus } from '@/services/manager/events/status'

/** A big event means many emails, one after the other. */
export const maxDuration = 300

/** Cancels the event and all its signups, and emails the guests. Nobody is refunded. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const event = z.guid().safeParse(id).success ? await getEvent(supabase, restaurantId, id) : null
  if (!event) return NextResponse.json({ error: 'This event no longer exists.' }, { status: 404 })
  if (['past', 'cancelled'].includes(eventStatus(event, new Date()))) {
    return NextResponse.json({ error: 'This event is already over or cancelled.' }, { status: 409 })
  }

  const signups = await getSignups(supabase, id)

  // Signups are written only with the secret key; the manager was checked above.
  const { data: cancelled, error } = await createAdminSupabaseClient().rpc('cancel_event', { p_restaurant_id: restaurantId, p_event_id: id })
  if (error) return NextResponse.json({ error: eventErrorMessage(error) }, { status: 500 })

  after(() => notifyEventCancelled(cancelled))
  const unreachable = signups?.filter((signup) => cancelled.includes(signup.id) && !signup.email).map((signup) => signup.name)
  return NextResponse.json({ id, emails: cancelled.length - (unreachable?.length ?? 0), unreachable: unreachable ?? [] })
}
