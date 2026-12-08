import 'server-only'
import path from 'node:path'
import { Font } from '@react-pdf/renderer'

// Full font files: the ones for web pages are split up, and č, š and ž would be missing. next.config.ts sends them along.
const file = (name: string) => path.join(process.cwd(), 'assets', 'fonts', name)

Font.register({ family: 'Barlow', fonts: [{ src: file('Barlow-Regular.ttf') }, { src: file('Barlow-SemiBold.ttf'), fontWeight: 600 }] })
Font.register({
  family: 'Barlow Condensed',
  fonts: [
    { src: file('BarlowCondensed-Light.ttf'), fontWeight: 300 },
    { src: file('BarlowCondensed-Regular.ttf') },
    { src: file('BarlowCondensed-Italic.ttf'), fontStyle: 'italic' },
    { src: file('BarlowCondensed-SemiBold.ttf'), fontWeight: 600 },
  ],
})
// Words are never split.
Font.registerHyphenationCallback((word) => [word])
