import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { BOOKING_CHANGED, bookingTimes, DAY_FULL } from '@/lib/bookings'
import { minutesOfDay } from '@/lib/dates'
import { getApiManager } from '@/lib/manager-api'
import { isFieldEnabled } from '@/lib/modules'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { bookingChangeSchema } from '@/schemas/manager/bookings'
import { dayFullResponse } from '@/services/manager/bookings/day-full'
import { guestFor, isSameGuest } from '@/services/manager/bookings/new-guest'
import { BOOKING_CHANGE_COLUMNS } from '@/services/manager/bookings/types'

const refuse = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status })

const CHANGED = 'Someone else has just changed this booking. It now shows what they saved; please check and try again.'

/**
 * Details of a booking: notes, table, area wish, delay, and since #77 guests, length and the guest's name and contact. With
 * `seen`, only while nobody else has changed it.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bookingChangeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || (parsed.data.spend_amount !== undefined && !isFieldEnabled({ id: restaurantId }, 'loyalty_and_spend'))) {
    return refuse('Some of the details are not valid.', 400)
  }
  if (!z.guid().safeParse(id).success) return refuse('This booking no longer exists.', 404)
  const { seen, over_limit, minutes, guest, ...fields } = parsed.data

  const { data: booking } = await supabase
    .from('bookings')
    .select('booking_date, start_time, party_size, guest_id, erased_at, updated_at, package_count, package:events(people_per_package), guests(first_name, last_name, email, phone)')
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    .maybeSingle()
  if (!booking) return refuse('This booking no longer exists.', 404)
  if (seen && Date.parse(booking.updated_at) !== Date.parse(seen)) return refuse(CHANGED, 409, BOOKING_CHANGED)

  // What the guests ordered must still fit.
  const fewest = (booking.package_count ?? 0) * (booking.package?.people_per_package ?? 0)
  if (fields.party_size !== undefined && fields.party_size < fewest) {
    return refuse(`The packages of this booking are for ${fewest} guests, so it can’t have fewer.`, 400)
  }

  const times = minutes === undefined ? null : bookingTimes(booking.booking_date, minutesOfDay(booking.start_time), minutes)
  if (minutes !== undefined && !times) return refuse('Bookings end by 23:59.', 400)

  const admin = createAdminSupabaseClient()
  let found: { id: string; created: boolean } | null = null
  const current = booking.guests
  const isSame = !!guest && !!current && (current.email ?? null) === guest.email && isSameGuest({ id: '', ...current }, guest) && (current.phone ?? '') === (guest.phone ?? '')
  if (guest && !isSame) {
    if (booking.erased_at) return refuse('This guest was erased, so the booking can’t get a name again.', 409)
    found = await guestFor(admin, guest)
    if (!found) return refuse('Not saved. Please try again.', 500)
  }

  const { data, error } = await admin
    .from('bookings')
    .update({
      ...fields,
      ...(times && { end_time: times.end_time }),
      ...(found && { guest_id: found.id }),
      ...(over_limit && { over_limit }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    // Unchanged since it was read above.
    .eq('updated_at', booking.updated_at)
    .select(BOOKING_CHANGE_COLUMNS)
    .maybeSingle()
  if ((error || !data) && found?.created) await admin.from('guests').delete().eq('id', found.id)
  if (error?.message.includes(DAY_FULL)) return dayFullResponse(supabase, restaurantId, booking.booking_date, (fields.party_size ?? 0) - booking.party_size)
  if (error?.message.includes('booking_not_movable')) return refuse('Only bookings that still count as guests can get another length.', 409)
  if (error) {
    console.error('[manager/bookings PATCH]', error)
    return refuse('Not saved. Please try again.', 500)
  }
  if (!data) return refuse(CHANGED, 409, BOOKING_CHANGED)

  // The guest row the booking had goes when nothing else needs it: no other booking, no login. Refused (and kept) when a
  // voucher or signup points to it.
  if (found && booking.guest_id && booking.guest_id !== found.id) {
    const { count } = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('guest_id', booking.guest_id)
    if (count === 0) await admin.from('guests').delete().eq('id', booking.guest_id).is('auth_user_id', null)
  }
  return NextResponse.json(data)
}

/** How long after adding a booking Undo can still remove it. */
const UNDO_ADD_MINUTES = 15

/**
 * Undo of "added" (#76): removes a booking staff have just added by mistake, and the guest row it brought along. Its number
 * is skipped. Answers `told` when the guest already got the confirmation.
 */
export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('bookings')
  if (manager.response) return manager.response
  if (!z.guid().safeParse(id).success) return refuse('This booking no longer exists.', 404)

  const admin = createAdminSupabaseClient()
  const since = new Date(Date.now() - UNDO_ADD_MINUTES * 60_000).toISOString()
  const { data: booking } = await admin.from('bookings').select('id, guest_id, source').eq('id', id).eq('restaurant_id', manager.restaurantId).maybeSingle()
  if (!booking) return refuse('This booking no longer exists.', 404)
  const { data: recent } = await admin.from('bookings').select('id').eq('id', id).neq('source', 'online').gte('created_at', since).is('erased_at', null).maybeSingle()
  if (!recent) return refuse('This booking can no longer be removed. Cancel it instead.', 409)

  const { data: sent } = await admin.from('messages').select('id').eq('booking_id', id).eq('audience', 'guest').eq('status', 'sent').limit(1)
  const { error } = await admin.from('bookings').delete().eq('id', id)
  if (error) {
    console.error('[manager/bookings DELETE]', error)
    return refuse('Not removed. Please try again.', 500)
  }

  // Only a guest row that came with this booking: no login, nothing else, and just as new.
  if (booking.guest_id) {
    const { count } = await admin.from('bookings').select('id', { count: 'exact', head: true }).eq('guest_id', booking.guest_id)
    if (count === 0) {
      // Refused (and kept) when a voucher or signup points to it.
      await admin.from('guests').delete().eq('id', booking.guest_id).is('auth_user_id', null).gte('created_at', since)
    }
  }
  return NextResponse.json({ told: (sent?.length ?? 0) > 0 })
}
