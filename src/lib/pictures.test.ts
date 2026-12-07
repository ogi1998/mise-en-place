import { expect, it } from 'vitest'
import { pictureType } from './pictures'

const bytes = (...parts: (string | number[])[]) => Uint8Array.from(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((char) => char.charCodeAt(0)) : part)))

it.each([
  ['JPEG', bytes([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'],
  ['PNG', bytes([0x89], 'PNG\r\n', [0x1a, 0x0a]), 'image/png'],
  ['WebP', bytes('RIFF', [1, 2, 3, 4], 'WEBPVP8 '), 'image/webp'],
  ['GIF', bytes('GIF89a'), undefined],
  ['SVG', bytes('<svg xmlns="http://www.w3.org/2000/svg">'), undefined],
  ['HTML', bytes('<script>alert(1)</script>'), undefined],
  ['sound in the same container as WebP', bytes('RIFF', [1, 2, 3, 4], 'WAVE'), undefined],
  ['nothing', bytes(), undefined],
])('recognises %s by its content', (_, file, type) => expect(pictureType(file)?.type).toBe(type))
