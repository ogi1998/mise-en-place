import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { newGuestSchema } from '@/schemas/manager/guests'

/**
 * Adds a guest to the book. With the email of someone known only from bookings, vouchers or signups it becomes their
 * entry, because the list joins people by email.
 */
export async function POST(request: NextRequest) {
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = newGuestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  const { name, email, phone, country, allergies, notes, tags } = parsed.data

  const { data, error } = await supabase
    .from('guest_book')
    .insert({ restaurant_id: restaurantId, name, email, phone: phone || null, country: country || null, allergies: allergies || null, notes: notes || null, tags })
    .select('id')
    .single()
  if (error?.code === '23505') return NextResponse.json({ error: 'A guest with this email is already in the book.' }, { status: 409 })
  if (error) {
    console.error('[manager/guests POST]', error)
    return NextResponse.json({ error: 'The guest could not be saved. Please try again.' }, { status: 500 })
  }
  return NextResponse.json(data, { status: 201 })
}
