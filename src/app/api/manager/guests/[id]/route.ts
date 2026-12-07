import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { guestChangeSchema } from '@/schemas/manager/guests'
import { getGuests } from '@/services/manager/guests/queries'

type Context = { params: Promise<{ id: string }> }

const GONE = 'This guest is no longer in the list. Please reload the page.'
const FAILED = 'The guest could not be saved. Please try again.'

/** Changes a guest. Someone known only from bookings, vouchers or signups gets their entry in the book now. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = guestChangeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })

  // Who it is comes from our own data, never from the browser.
  const guests = await getGuests(supabase)
  if (!guests) return NextResponse.json({ error: FAILED }, { status: 500 })
  const guest = guests.find(({ ids }) => ids.includes(id))
  if (!guest) return NextResponse.json({ error: GONE }, { status: 404 })

  const book = supabase.from('guest_book')
  const { data, error } = guest.inBook
    ? await book.update({ ...parsed.data, updated_at: new Date().toISOString() }).eq('id', guest.id).eq('restaurant_id', restaurantId).select('id').maybeSingle()
    : await book.insert({
        restaurant_id: restaurantId,
        name: guest.name.slice(0, 150),
        email: guest.email && guest.email.length <= 254 ? guest.email : null,
        phone: guest.phone?.slice(0, 40) ?? null,
        language: guest.language,
        ...parsed.data,
      }).select('id').single()
  // A colleague has just added them.
  if (error?.code === '23505') return NextResponse.json({ error: GONE }, { status: 409 })
  if (error) {
    console.error('[manager/guests PATCH]', error)
    return NextResponse.json({ error: FAILED }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: GONE }, { status: 404 })
  return NextResponse.json(data)
}

/** Deletes the entry in the book. Bookings, vouchers and signups stay, so someone who has any stays in the list. */
export async function DELETE(_request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager
  if (!z.guid().safeParse(id).success) return NextResponse.json({ error: GONE }, { status: 404 })

  const { data, error } = await supabase.from('guest_book').delete().eq('id', id).eq('restaurant_id', restaurantId).select('id').maybeSingle()
  if (error) {
    console.error('[manager/guests DELETE]', error)
    return NextResponse.json({ error: 'The guest could not be deleted. Please try again.' }, { status: 500 })
  }
  if (!data) return NextResponse.json({ error: 'This guest is not in the guest book, so there is nothing to delete.' }, { status: 404 })
  return NextResponse.json(data)
}
