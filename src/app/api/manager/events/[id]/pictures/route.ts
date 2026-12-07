import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { MAX_PICTURE_BYTES, MAX_PICTURES, pictureType } from '@/lib/pictures'
import { deletePictures, storePicture } from '@/services/manager/events/picture-files'
import { EVENT_CHANGED, getEvent } from '@/services/manager/events/queries'
import { isEventLocked } from '@/services/manager/events/status'

type Context = { params: Promise<{ id: string }> }

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** The manager's event, if it may be changed and is still the version the form shows (?version=updated_at). */
async function openEvent(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('events')
  if (manager.response) return { response: manager.response }
  const { supabase, restaurantId } = manager

  const event = z.guid().safeParse(id).success ? await getEvent(supabase, restaurantId, id) : null
  if (!event) return { response: refuse('This event no longer exists.', 404) }
  if (isEventLocked(event, new Date())) return { response: refuse('Cancelled and past events can’t be changed.', 409) }
  if (event.updated_at !== request.nextUrl.searchParams.get('version')) return { response: refuse(EVENT_CHANGED, 409) }

  /** false when someone else was faster. */
  async function savePictures(pictures: string[]) {
    const { data, error } = await supabase
      .from('events')
      .update({ pictures, updated_at: new Date().toISOString() })
      .eq('id', id)
      .eq('restaurant_id', restaurantId)
      .eq('updated_at', event!.updated_at)
      .select('pictures, updated_at')
      .maybeSingle()
    if (error) console.error('[events/pictures]', error)
    return data
  }
  return { response: null, event, restaurantId, savePictures }
}

/** Adds one picture; the body is the file itself. */
export async function POST(request: NextRequest, context: Context) {
  const opened = await openEvent(request, context)
  if (opened.response) return opened.response
  const { event, restaurantId, savePictures } = opened

  if (event.pictures.length >= MAX_PICTURES) return refuse('Four pictures is the most.', 409)
  if (Number(request.headers.get('content-length')) > MAX_PICTURE_BYTES) return refuse('This picture is too big.', 413)
  const bytes = new Uint8Array(await request.arrayBuffer())
  if (bytes.length > MAX_PICTURE_BYTES) return refuse('This picture is too big.', 413)
  const type = pictureType(bytes)
  if (!type) return refuse('Choose a JPEG, PNG or WebP picture.', 415)

  const url = await storePicture(restaurantId, event.id, bytes, type)
  if (!url) return refuse('The picture could not be saved. Please try again.', 500)
  const saved = await savePictures([...event.pictures, url])
  if (!saved) {
    await deletePictures(restaurantId, [url])
    return refuse(EVENT_CHANGED, 409)
  }
  return NextResponse.json(saved)
}

const orderSchema = z.object({ pictures: z.array(z.string()).max(MAX_PICTURES) }).strict()

/** Another order, or fewer pictures. New ones come in only through POST. */
export async function PATCH(request: NextRequest, context: Context) {
  const opened = await openEvent(request, context)
  if (opened.response) return opened.response
  const { event, restaurantId, savePictures } = opened

  const parsed = orderSchema.safeParse(await request.json().catch(() => null))
  const pictures = parsed.data?.pictures
  if (!pictures || new Set(pictures).size !== pictures.length || !pictures.every((url) => event.pictures.includes(url))) {
    return refuse('Some of the details are not valid.', 400)
  }

  const saved = await savePictures(pictures)
  if (!saved) return refuse(EVENT_CHANGED, 409)
  await deletePictures(restaurantId, event.pictures.filter((url) => !pictures.includes(url)))
  return NextResponse.json(saved)
}
