/** Rules for uploaded pictures, shared by the browser (which shrinks them) and the server (which checks them again). */
export const MAX_PICTURES = 4
export const MAX_PICTURE_BYTES = 300_000
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** What the file really is, from its first bytes; a name or content type can say anything. */
export function pictureType(bytes: Uint8Array): { type: string; extension: string } | null {
  const starts = (signature: number[], at = 0) => signature.every((byte, index) => bytes[at + index] === byte)
  if (starts([0xff, 0xd8, 0xff])) return { type: 'image/jpeg', extension: 'jpg' }
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { type: 'image/png', extension: 'png' }
  // 'RIFF' .... 'WEBP'
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return { type: 'image/webp', extension: 'webp' }
  return null
}

// Longest side and quality; the next one only when the picture is still too big.
const ATTEMPTS = [[1600, 0.82], [1280, 0.78], [1024, 0.72], [800, 0.66]] as const

/**
 * Browser only. Draws the picture again, smaller, until it fits. Always, also when it is small already: that drops
 * what phones hide in a photo, like the place it was taken. Throws an Error with a message for staff.
 */
export async function shrinkPicture(file: File): Promise<Blob> {
  if (!PICTURE_TYPES.includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP picture.')
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) throw new Error('This file can’t be opened as a picture.')

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  try {
    for (const [side, quality] of context ? ATTEMPTS : []) {
      const scale = Math.min(1, side / Math.max(bitmap.width, bitmap.height))
      canvas.width = Math.max(1, Math.round(bitmap.width * scale))
      canvas.height = Math.max(1, Math.round(bitmap.height * scale))
      context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
      for (const type of ['image/webp', 'image/jpeg']) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
        // A browser that can't write WebP answers with a PNG.
        if (blob?.type === type && blob.size <= MAX_PICTURE_BYTES) return blob
      }
    }
  } finally {
    bitmap.close()
  }
  throw new Error('This picture is too big even after shrinking. Choose a smaller one.')
}
