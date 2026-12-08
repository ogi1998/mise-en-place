import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { eraseGuestSchema } from '@/schemas/manager/guests'
import { confirmsErase, personRecords, toGuest } from '@/services/manager/guests/people'
import { keepOnlyReceipts } from '@/services/vouchers/document-files'
import { getPerson } from '@/services/manager/guests/queries'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const FAILED = 'The guest could not be erased. Nothing was changed. Please try again.'

/** Why the database refused; it checks and erases in one step. */
const REFUSED: Record<string, string> = {
  guest_has_coming_visit: 'This guest has a booking or event today or later. Cancel it first, or erase them after the visit.',
  guest_has_unpaid_voucher: 'This guest has a voucher order that isn’t paid. Mark it paid, cancel or delete it in Vouchers first.',
}

/** Removes a guest's personal data at this restaurant for good. Numbers, dates and amounts stay, as "Erased guest". */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = eraseGuestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)

  // Who it is and which records are theirs comes from our own data, never from the browser.
  const person = await getPerson(supabase, id)
  if (person === undefined) return refuse('This guest is no longer in the list. Please reload the page.', 404)
  if (!person) return refuse(FAILED, 500)
  if (!confirmsErase(toGuest(person), parsed.data.confirm)) return refuse('What you typed doesn’t match this guest. Nothing was erased.', 400)

  const records = personRecords(person)
  const { error } = await createAdminSupabaseClient().rpc('erase_guest', { p_restaurant_id: restaurantId, ...records })
  if (error) {
    const reason = REFUSED[error.message]
    if (!reason) console.error('[manager/guests erase]', error)
    return reason ? refuse(reason, 409) : refuse(FAILED, 500)
  }
  // Their pro-formas have the name and address too.
  await Promise.all(records.p_vouchers.map((voucher) => keepOnlyReceipts({ id: voucher, restaurant_id: restaurantId })))
  return NextResponse.json({ erased: true })
}
