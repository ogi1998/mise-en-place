import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { signupSchema } from '@/schemas/manager/signups'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { addedSignup, canAddGuest } from '@/services/manager/events/signups'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** Staff add a guest. The database gives the number and refuses more places than there are. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = signupSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const event = z.guid().safeParse(id).success ? await getEvent(supabase, restaurantId, id) : null
  if (!event) return refuse('This event no longer exists.', 404)
  if (!canAddGuest(event, new Date())) return refuse('Guests can’t be added to this event any more.', 409)
  const signup = addedSignup(parsed.data, event)
  if (!signup) return refuse('Some of the details are not valid.', 400)

  // Signups are written only with the secret key; the manager was checked above.
  const { data, error } = await createAdminSupabaseClient()
    .from('event_signups')
    .insert({ ...signup, restaurant_id: restaurantId, event_id: id, reference: '' })
    .select('id, reference')
    .single()
  if (error) return refuse(eventErrorMessage(error), error.code === 'P0001' ? 409 : 500)
  return NextResponse.json(data)
}
