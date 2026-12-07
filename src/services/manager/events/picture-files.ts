import 'server-only'
import { randomUUID } from 'node:crypto'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

const BUCKET = 'event-covers'

/**
 * The files behind events.pictures (public links). Only the server writes the bucket, with the secret key, so the
 * caller must have checked the manager. Every file lives in its restaurant's folder, and nothing outside it is touched.
 */
function filePath(restaurantId: string, url: string): string | null {
  const path = decodeURIComponent(url.split(`/object/public/${BUCKET}/`)[1] ?? '')
  return path.startsWith(`${restaurantId}/`) && !path.includes('..') ? path : null
}

const files = () => createAdminSupabaseClient().storage.from(BUCKET)
const newPath = (restaurantId: string, eventId: string, extension: string) => `${restaurantId}/${eventId}/${randomUUID()}.${extension}`

/** Returns the public link, or null when it failed. */
export async function storePicture(restaurantId: string, eventId: string, bytes: Uint8Array, { type, extension }: { type: string; extension: string }): Promise<string | null> {
  const path = newPath(restaurantId, eventId, extension)
  // Names are never reused, so browsers may keep a picture for a year.
  const { error } = await files().upload(path, bytes, { contentType: type, cacheControl: '31536000' })
  if (error) console.error('[storePicture]', error)
  return error ? null : files().getPublicUrl(path).data.publicUrl
}

/** Own files for a duplicated event, so deleting the old one doesn't break it. Leaves out what can't be copied. */
export async function copyPictures(restaurantId: string, eventId: string, urls: string[]): Promise<string[]> {
  const copies = await Promise.all(urls.map(async (url) => {
    const from = filePath(restaurantId, url)
    if (!from) return null
    const path = newPath(restaurantId, eventId, from.split('.').pop() ?? 'jpg')
    const { error } = await files().copy(from, path)
    if (error) console.error('[copyPictures]', error)
    return error ? null : files().getPublicUrl(path).data.publicUrl
  }))
  return copies.filter((url) => url !== null)
}

/** A file that stays behind hurts nobody, so this only logs. */
export async function deletePictures(restaurantId: string, urls: string[]): Promise<void> {
  const paths = urls.map((url) => filePath(restaurantId, url)).filter((path) => path !== null)
  if (!paths.length) return
  const { error } = await files().remove(paths)
  if (error) console.error('[deletePictures]', error)
}
