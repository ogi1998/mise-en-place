import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { guestChangeSchema } from '@/schemas/manager/guests'
import { aliasesFor, toGuest } from '@/services/manager/guests/people'
import { getHistory, getPerson } from '@/services/manager/guests/queries'

type Context = { params: Promise<{ id: string }> }

const GONE = 'This guest is no longer in the list. Please reload the page.'
const FAILED = 'The guest could not be saved. Please try again.'

/** The person's bookings, vouchers and event signups, for the profile. */
export async function GET(_request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response

  const person = await getPerson(manager.supabase, id)
  if (person === undefined) return NextResponse.json({ error: GONE }, { status: 404 })
  const history = person && await getHistory(manager.supabase, manager.restaurantId, person)
  return history ? NextResponse.json(history) : NextResponse.json({ error: 'This could not be loaded.' }, { status: 500 })
}

/** Changes a guest. Someone known only from bookings, vouchers or signups gets their entry in the book now. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = guestChangeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  const change = parsed.data

  // Who it is comes from our own data, never from the browser.
  const person = await getPerson(supabase, id)
  if (person === undefined) return NextResponse.json({ error: GONE }, { status: 404 })
  if (!person) return NextResponse.json({ error: FAILED }, { status: 500 })
  if (change.phone === null && person.contacts.some((contact) => contact.phone?.trim())) {
    return NextResponse.json({ error: 'The guest gave this number when booking. You can change it, but not remove it.' }, { status: 409 })
  }

  const guest = toGuest(person)
  const identity = {
    name: change.name ?? guest.name.slice(0, 150),
    email: change.email ?? (guest.email && guest.email.length <= 254 ? guest.email : null),
    phone: change.phone === undefined ? guest.phone?.slice(0, 40) ?? null : change.phone,
  }
  const changesIdentity = change.name !== undefined || change.email !== undefined || change.phone !== undefined

  const book = supabase.from('guest_book')
  const { data, error } = person.entry
    ? await book
        .update({ ...change, ...(changesIdentity && { aliases: aliasesFor(person, { ...person.entry, ...change }) }), updated_at: new Date().toISOString() })
        .eq('id', person.entry.id).eq('restaurant_id', restaurantId).select('id').maybeSingle()
    : await book.insert({ language: guest.language, ...change, ...identity, aliases: aliasesFor(person, identity), restaurant_id: restaurantId }).select('id').single()
  if (error?.code === '23505') {
    return NextResponse.json({ error: change.email ? 'Another guest in the book has this email.' : GONE }, { status: 409 })
  }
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
