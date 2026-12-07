import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { eventStatus } from '@/services/manager/events/status'

/** Cancels the event and all its signups. Nobody is refunded; the emails to guests come with #56. */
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

  // Signups are written only with the secret key; the manager was checked above.
  const { error } = await createAdminSupabaseClient().rpc('cancel_event', { p_restaurant_id: restaurantId, p_event_id: id })
  if (error) return NextResponse.json({ error: eventErrorMessage(error) }, { status: 500 })
  return NextResponse.json({ id })
}
