import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { eventUpdateSchema, missingToPublish } from '@/schemas/manager/events'
import { eventRow } from '@/services/manager/events/form'
import { eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { isEventLocked } from '@/services/manager/events/status'

const CHANGED = 'Someone else changed this event in the meantime. Reload the page and make your changes again.'

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = eventUpdateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) {
    return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  }
  const { event, publish, updated_at } = parsed.data

  const current = await getEvent(supabase, restaurantId, id)
  if (!current) return NextResponse.json({ error: 'This event no longer exists.' }, { status: 404 })
  if (isEventLocked(current, new Date())) {
    return NextResponse.json({ error: 'Cancelled and past events can’t be changed.' }, { status: 409 })
  }

  // A published event stays published, so it must stay complete.
  const published = publish || current.status === 'published'
  const missing = missingToPublish(event)
  if (published && missing.length) return NextResponse.json({ error: `To publish, add ${missing.join(', ')}.` }, { status: 400 })

  const { data, error } = await supabase
    .from('events')
    .update({ ...eventRow(event), status: published ? 'published' : 'draft', updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    // Only the version the form was opened with, so two people can't overwrite each other.
    .eq('updated_at', updated_at)
    .eq('status', current.status)
    .select('id, updated_at')
    .maybeSingle()
  if (error) {
    const message = eventErrorMessage(error)
    return NextResponse.json({ error: message }, { status: error.code === 'P0001' ? 409 : 500 })
  }
  if (!data) return NextResponse.json({ error: CHANGED }, { status: 409 })
  return NextResponse.json(data)
}
