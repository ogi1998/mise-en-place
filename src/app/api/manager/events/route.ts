import { randomUUID } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { getApiManager } from '@/lib/manager-api'
import { eventCreateSchema, missingToPublish } from '@/schemas/manager/events'
import { eventRow } from '@/services/manager/events/form'
import { copyPictures, deletePictures } from '@/services/manager/events/picture-files'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'

export async function POST(request: NextRequest) {
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = eventCreateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  const { event, publish, copy_of } = parsed.data

  const missing = missingToPublish(event)
  if (publish && missing.length) return NextResponse.json({ error: `To publish, add ${missing.join(', ')}.` }, { status: 400 })

  const id = randomUUID()
  const original = copy_of ? await getEvent(supabase, restaurantId, copy_of) : null
  const pictures = original ? await copyPictures(restaurantId, id, original.pictures) : []

  const { data, error } = await supabase
    .from('events')
    .insert({ ...eventRow(event), id, pictures, restaurant_id: restaurantId, status: publish ? 'published' : 'draft' })
    .select('id, updated_at')
    .single()
  if (error) {
    await deletePictures(restaurantId, pictures)
    return NextResponse.json({ error: eventErrorMessage(error) }, { status: 500 })
  }
  return NextResponse.json({ ...data, pictures_lost: (original?.pictures.length ?? 0) - pictures.length })
}
