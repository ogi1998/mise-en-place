import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { eventCreateSchema, missingToPublish } from '@/schemas/manager/events'
import { eventRow } from '@/services/manager/events/form'
import { eventErrorMessage } from '@/services/manager/events/queries'

export async function POST(request: NextRequest) {
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = eventCreateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  const { event, publish } = parsed.data

  const missing = missingToPublish(event)
  if (publish && missing.length) return NextResponse.json({ error: `To publish, add ${missing.join(', ')}.` }, { status: 400 })

  const { data, error } = await supabase
    .from('events')
    .insert({ ...eventRow(event), restaurant_id: restaurantId, status: publish ? 'published' : 'draft' })
    .select('id, updated_at')
    .single()
  if (error) return NextResponse.json({ error: eventErrorMessage(error) }, { status: 500 })
  return NextResponse.json(data)
}
