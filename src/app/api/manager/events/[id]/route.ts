import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { eventUpdateSchema, missingToPublish } from '@/schemas/manager/events'
import { eventRow } from '@/services/manager/events/form'
import { deletePictures } from '@/services/manager/events/picture-files'
import { EVENT_CHANGED, eventErrorMessage, getEvent } from '@/services/manager/events/queries'
import { eventStatus, isEventLocked } from '@/services/manager/events/status'

type Context = { params: Promise<{ id: string }> }

export async function PUT(request: NextRequest, { params }: Context) {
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
  if (!data) return NextResponse.json({ error: EVENT_CHANGED }, { status: 409 })
  return NextResponse.json(data)
}

const closeSchema = z.object({ signups_closed: z.boolean() }).strict()

/** Closes or reopens sign-ups. Leaves updated_at alone: the form doesn't save this, so an open form stays valid. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = closeSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) {
    return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })
  }
  const event = await getEvent(supabase, restaurantId, id)
  if (!event || event.kind === 'package') return NextResponse.json({ error: 'This event no longer exists.' }, { status: 404 })
  if (['past', 'cancelled'].includes(eventStatus(event, new Date()))) {
    return NextResponse.json({ error: 'This event is already over or cancelled.' }, { status: 409 })
  }

  const { data, error } = await supabase
    .from('events')
    .update(parsed.data)
    .eq('id', id)
    .eq('restaurant_id', restaurantId)
    .neq('status', 'cancelled')
    .select('id')
    .maybeSingle()
  if (error) return NextResponse.json({ error: eventErrorMessage(error) }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'This event is already over or cancelled.' }, { status: 409 })
  return NextResponse.json(data)
}

/** The database refuses it once there are signups. */
export async function DELETE(_request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager
  if (!z.guid().safeParse(id).success) return NextResponse.json({ error: 'This event no longer exists.' }, { status: 404 })

  const { data, error } = await supabase.from('events').delete().eq('id', id).eq('restaurant_id', restaurantId).select('id, pictures').maybeSingle()
  if (error) return NextResponse.json({ error: eventErrorMessage(error) }, { status: error.code === '23503' ? 409 : 500 })
  if (!data) return NextResponse.json({ error: 'This event no longer exists.' }, { status: 404 })
  await deletePictures(restaurantId, data.pictures)
  return NextResponse.json({ id })
}
