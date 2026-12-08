import { after, NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { notifyNewSignup } from '@/lib/messages/event-notify'
import { isModuleEnabled } from '@/lib/modules'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { eventSignupSchema } from '@/schemas/guest/event-signup'
import { bookableEvent, guestSignup } from '@/services/guest/events/booking'
import { getBookableRow } from '@/services/guest/events/queries'
import { signupPath } from '@/services/guest/events/signup-view'

/**
 * A guest books places, signs up for free or joins the waiting list. No login (#95 adds the bot check and limits).
 * 201 { path }: the guest's private link · 409 { event }: not possible any more, with the event as it is now · 404 gone
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const parsed = eventSignupSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid signup' }, { status: 400 })
  const gone = () => NextResponse.json({ error: 'Event not found' }, { status: 404 })
  if (!z.guid().safeParse(id).success) return gone()

  const supabase = createAdminSupabaseClient()
  const { data: owner } = await supabase
    .from('events')
    .select(`restaurants!inner(id, is_active, available_languages, ${BUSINESS_COLUMNS})` as const)
    .eq('id', id)
    .maybeSingle()
  const restaurant = owner?.restaurants
  if (!restaurant?.is_active || !isModuleEnabled({ id: restaurant.id }, 'events')) return gone()
  const canPay = !!getPayee(restaurant)

  const now = new Date()
  const row = await getBookableRow(restaurant.id, id)
  const event = row && bookableEvent(row, canPay, now)
  if (!event) return gone()
  const signup = guestSignup(parsed.data, event, row, now)
  if (!signup) return NextResponse.json({ event }, { status: 409 })

  // The database gives the number and counts again under a lock, so two guests can't take the same last place.
  const { data, error } = await supabase
    .from('event_signups')
    .insert({ ...signup, language: pickLanguage(enabledLanguages(restaurant.available_languages), parsed.data.language), restaurant_id: restaurant.id, event_id: id, reference: '' })
    .select('id, access_token, language')
    .single()
  if (error?.message === 'event_cancelled') return gone()
  if (error?.message === 'event_full' || error?.message === 'day_full') {
    const fresh = await getBookableRow(restaurant.id, id)
    const current = fresh && bookableEvent(fresh, canPay, new Date())
    return current ? NextResponse.json({ event: current }, { status: 409 }) : gone()
  }
  if (error) {
    console.error('[widget/events/signups]', error)
    return NextResponse.json({ error: 'Signup failed' }, { status: 500 })
  }

  after(() => notifyNewSignup(data.id))
  return NextResponse.json({ path: `${signupPath(data.access_token)}?lang=${data.language}` }, { status: 201 })
}
