import { createSupabaseServerClient } from '@/lib/supabase-server'
import { guestUpdateSchema } from '@/schemas/manager/guests'
import { NextRequest, NextResponse } from 'next/server'

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = await createSupabaseServerClient()

  // 1. Must be a logged-in manager with a restaurant.
  //    (Not requireRestaurant(): its redirect('/login') would answer this API call
  //    with the login page, which the browser would treat as a successful save.)
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id')
    .eq('id', user.id)
    .single()
  const restaurantId = profile?.restaurant_id
  if (!restaurantId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  // 2. Only whitelisted fields; anything else (auth_user_id, lifetime_spend, ...) is rejected.
  const parsed = guestUpdateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid guest data' }, { status: 400 })
  }

  // 3. The guest must belong to this restaurant, i.e. have at least one booking here.
  //    Answer 404 (not 403) so the route doesn't reveal that the guest exists elsewhere.
  const { data: link } = await supabase
    .from('bookings')
    .select('id')
    .eq('guest_id', id)
    .eq('restaurant_id', restaurantId)
    .limit(1)
    .maybeSingle()
  if (!link) return NextResponse.json({ error: 'Guest not found' }, { status: 404 })

  const { error } = await supabase
    .from('guests')
    .update(parsed.data)
    .eq('id', id)

  // 4. Log the real DB error on the server; send only a generic message to the browser.
  if (error) {
    console.error('[manager/guests PATCH] update failed:', error)
    return NextResponse.json({ error: 'Failed to save guest' }, { status: 500 })
  }
  return NextResponse.json({ ok: true })
}
