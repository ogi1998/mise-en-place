import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { notifyPaymentTooLate, notifyPlaceHeld, notifySignedUp } from '@/lib/messages/event-notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { signupActionSchema } from '@/schemas/manager/signups'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { getSignups, signupActions, signupChanges } from '@/services/manager/events/signups'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const CHANGED = 'This is not possible any more; something has changed. Close the panel and open it again.'

/**
 * Mark paid, check in, give a place, cancel, or a payment that arrived too late. Only a given place and a late payment
 * send an email; the answer waits for it, so staff know whether to tell the guest themselves.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string; signupId: string }> }) {
  const { id, signupId } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = signupActionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const { action } = parsed.data

  const [event, signups] = z.guid().safeParse(id).success
    ? await Promise.all([getEvent(supabase, restaurantId, id), getSignups(supabase, id)])
    : [null, null]
  const signup = signups?.find((s) => s.id === signupId)
  if (!event || !signups || !signup) return refuse('This signup no longer exists.', 404)

  const now = new Date()
  const firstWaiting = signups.find((s) => s.state === 'waiting')?.id ?? null
  if (!signupActions(signup, event, firstWaiting, now).includes(action)) return refuse(CHANGED, 409)

  // Only if it is still as we checked it, so two clicks or two people can't do it twice.
  let update = createAdminSupabaseClient()
    .from('event_signups')
    .update(signupChanges(action, signup, event, now))
    .eq('id', signupId)
    .eq('restaurant_id', restaurantId)
    .eq('state', signup.state)
  if (action === 'mark_paid' || action === 'paid_too_late') update = update.is('paid_at', null)
  if (action === 'check_in') update = update.is('checked_in_at', null)
  const { data, error } = await update.select('id').maybeSingle()
  if (error) return refuse(eventErrorMessage(error), error.code === 'P0001' ? 409 : 500)
  if (!data) return refuse(CHANGED, 409)

  if (action === 'give_place') return NextResponse.json({ ...data, emailed: await (signup.payment_method === 'none' ? notifySignedUp : notifyPlaceHeld)(signupId) })
  if (action === 'paid_too_late') return NextResponse.json({ ...data, emailed: await notifyPaymentTooLate(signupId) })
  return NextResponse.json(data)
}
