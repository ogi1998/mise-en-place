import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { openingHoursSchema } from '@/schemas/manager/settings/opening-hours'

/** Saves both seasons and the holidays together. Answers with the hours as they were saved. */
export async function PUT(request: NextRequest) {
  const manager = await getApiManager('opening_hours')
  if (manager.response) return manager.response

  const parsed = openingHoursSchema.safeParse(await request.json().catch(() => null))
  // The form says what is wrong before it sends anything.
  if (!parsed.success) return NextResponse.json({ error: 'Some of the hours are not valid.' }, { status: 400 })

  const { error } = await createAdminSupabaseClient()
    .from('opening_hours')
    .upsert({ ...parsed.data, restaurant_id: manager.restaurantId, updated_at: new Date().toISOString() })
  if (error) {
    console.error('[manager/opening-hours PUT]', error)
    return NextResponse.json({ error: 'Not saved. Please try again.' }, { status: 500 })
  }
  return NextResponse.json(parsed.data)
}
