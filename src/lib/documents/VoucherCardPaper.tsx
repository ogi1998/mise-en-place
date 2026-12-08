import 'server-only'
import type { ReactNode } from 'react'
import { Document, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import qrcodegen from 'nayuki-qr-code-generator'
import { fittingSize, type VoucherCard } from '@/services/vouchers/card'
import './fonts'
import QrCode from './QrCode'

const INK = '#1d1d1b'
const SOFT = '#4a4843'
const FOLD = '#c0bcb4'
const mm = (value: number) => (value / 25.4) * 72
/** Of the font, in parts of its size: from the top of a line to its capitals, and the height of a capital. */
const ABOVE = 0.3
const CAPITAL = 0.7
const heightOf = (points: number) => (points / 72) * 25.4
/** How wide a line of big capitals is, about, in mm. */
const widthOf = (line: string, size: number) => line.length * heightOf(size) * 0.41

/** Lines are so close that the dots and hooks of Ü or Č would touch the line above: then all of them get smaller. */
const withMarks = (lines: string[], size: number, step: number) => (lines.slice(1).some((line) => line !== line.normalize('NFD')) ? Math.min(size, mm(step) / (CAPITAL + 0.27)) : size)

const s = StyleSheet.create({
  page: { fontFamily: 'Barlow Condensed', color: INK, backgroundColor: '#ffffff' },
  big: { fontWeight: 600, lineHeight: 1 },
  sample: { position: 'absolute', top: mm(120), left: mm(25), fontWeight: 600, lineHeight: 1, color: '#c0392b', opacity: 0.16, transform: 'rotate(-30deg)' },
})

/** Where things are, in mm and points, from the client's two artworks. His logo, awards and background come later. */
type Layout = {
  left: number
  width: number
  name: { y: number; size: number }
  /** Our greeting; a dedication starts higher and has more room */
  greeting: { y: number; title: number; text: number; personalY: number; personalHeight: number }
  qr: { y: number; side: number }
  online: { x: number; y: number } | null
  big: { y: number; step: number; size: number }
  side: { size: number; step: number; right: number }
  /** Both next to a big line; on the letter the wine's line depends on the language, and the stay is below */
  wineRow: 0 | 2 | null
  stay: { y: number } | { row: 2 }
  contact: { x: number; y: number; size: number }
  small: { y: number; size: number }
  /** Runs upwards from y */
  spine: { x: number; y: number; length: number; size: number }
}

const LETTER: Layout = {
  left: 60.1, width: 137,
  name: { y: 17, size: 46 },
  greeting: { y: 43.4, title: 24, text: 14, personalY: 38, personalHeight: 22 },
  qr: { y: 74.2, side: 20.1 },
  online: { x: 85.7, y: 81.5 },
  big: { y: 100.25, step: 19.49, size: 70 },
  side: { size: 32, step: 9.58, right: 13 },
  wineRow: null,
  stay: { y: 166.5 },
  contact: { x: 60.1, y: 214, size: 14 },
  small: { y: 254, size: 12 },
  spine: { x: 11.5, y: 194, length: 91, size: 14 },
}

const CARD: Layout = {
  left: 13, width: 122,
  name: { y: 9, size: 34 },
  greeting: { y: 35, title: 16.5, text: 13.5, personalY: 25, personalHeight: 18 },
  qr: { y: 106.8, side: 19.3 },
  online: null,
  big: { y: 51.5, step: 16.9, size: 52.4 },
  side: { size: 24, step: 7.14, right: 15 },
  wineRow: 0,
  stay: { row: 2 },
  contact: { x: 35.5, y: 106, size: 12.5 },
  small: { y: 130.5, size: 8 },
  spine: { x: 141, y: 143, length: 136, size: 13 },
}

function At({ x, right, y, width, children }: { x?: number; right?: number; y: number; width?: number; children: ReactNode }) {
  return (
    <View style={{ position: 'absolute', top: mm(y), ...(x !== undefined && { left: mm(x) }), ...(right !== undefined && { right: mm(right), alignItems: 'flex-end' }), ...(width !== undefined && { width: mm(width) }) }}>
      {children}
    </View>
  )
}

/** Wine and stay: smaller capitals, two lines close together. `room`: how wide they may be, in mm. */
function SideLines({ lines, side, room }: { lines: string[]; side: Layout['side']; room: number }) {
  const { size, step } = sideSize(lines, side, room)
  return lines.map((line, index) => <Text key={index} style={[s.big, { fontSize: size, marginTop: index ? step - size : 0 }]}>{line}</Text>)
}
const sideSize = (lines: string[], side: Layout['side'], room: number) => {
  const max = withMarks(lines, side.size, side.step)
  const scale = Math.min(1, room / Math.max(...lines.map((line) => widthOf(line, max) * 1.05)))
  return { size: max * scale, step: mm(side.step) * scale }
}

function linkModules(link: string): boolean[][] {
  const qr = qrcodegen.QrCode.encodeText(link, qrcodegen.QrCode.Ecc.MEDIUM)
  return Array.from({ length: qr.size }, (_, y) => Array.from({ length: qr.size }, (_, x) => qr.getModule(x, y)))
}

function Artwork({ card, layout: l, link }: { card: VoucherCard; layout: Layout; link: string | null }) {
  const { title, text } = card.greeting
  const isPersonal = title === null
  const textHeight = isPersonal ? l.greeting.personalHeight : 10
  const bigSize = withMarks(card.big, l.big.size, l.big.step)
  // Smaller letters stand on the same lines.
  const bigY = (row: number) => l.big.y + row * l.big.step + heightOf(l.big.size - bigSize)
  /** Two small lines to the right of a big one, starting at the top of its capitals. */
  const nextTo = (row: number, lines: string[]) => {
    const room = l.width - widthOf(card.big[row], bigSize) - 5
    return <At right={l.side.right} y={bigY(row) + ABOVE * heightOf(bigSize - sideSize(lines, l.side, room).size)}><SideLines lines={lines} side={l.side} room={room} /></At>
  }
  const spine = `${card.name}  |  ${card.issued}`

  return (
    <>
      <At x={l.left} y={l.name.y} width={l.width}>
        <Text style={[s.big, { fontSize: fittingSize(card.name, l.width, l.name.size * 0.45, { max: l.name.size, min: 14, em: 0.47 }) }]}>{card.name}</Text>
      </At>

      <At x={l.left} y={isPersonal ? l.greeting.personalY : l.greeting.y} width={l.width}>
        {title && <Text style={{ fontSize: fittingSize(title, l.width, l.greeting.title * 0.45, { max: l.greeting.title, min: 9, em: 0.46 }), fontWeight: 600, lineHeight: 1.15 }}>{title}</Text>}
        <Text style={{ fontSize: fittingSize(text, l.width, textHeight, { max: l.greeting.text, min: 6.5, em: 0.38 }), fontWeight: 300, lineHeight: 1.2, marginTop: 2 }}>{text}</Text>
      </At>

      {link && <At x={l.left} y={l.qr.y}><QrCode side={mm(l.qr.side)} border={0} modules={linkModules(link)} /></At>}
      {link && l.online && <At x={l.online.x} y={l.online.y}><Text style={{ fontSize: 14, lineHeight: 1.2, color: SOFT }}>{card.online}</Text></At>}

      {card.big.map((line, index) => <At key={index} x={l.left} y={bigY(index)}><Text style={[s.big, { fontSize: bigSize }]}>{line}</Text></At>)}
      {card.wine && nextTo(l.wineRow ?? card.wine.row, card.wine.lines)}
      {card.stay && ('row' in l.stay ? nextTo(l.stay.row, card.stay) : <At x={l.left} y={l.stay.y}><SideLines lines={card.stay} side={l.side} room={l.width} /></At>)}

      <At x={link ? l.contact.x : l.left} y={l.contact.y}>
        {[card.arrival, ...card.contact].map((line, index) => <Text key={index} style={{ fontSize: l.contact.size, lineHeight: 1.2, marginBottom: 1, color: SOFT }}>{line}</Text>)}
      </At>

      <At x={l.left} y={l.small.y} width={l.width}>
        {card.small.map((line) => <Text key={line} style={{ fontSize: l.small.size, lineHeight: 1.25, fontStyle: 'italic', color: SOFT }}>{line}</Text>)}
      </At>

      <Text style={{ position: 'absolute', left: mm(l.spine.x), top: mm(l.spine.y), width: mm(l.spine.length), transformOrigin: '0 0', transform: 'rotate(-90deg)', fontWeight: 600, lineHeight: 1.1, fontSize: fittingSize(spine, l.spine.length, 6, { max: l.spine.size, min: 6, em: 0.41 }) }}>{spine}</Text>
    </>
  )
}

/** The voucher itself. `link`: the restaurant's public page for the QR code, never the buyer's private link. */
export default function VoucherCardPaper({ card, link }: { card: VoucherCard; link: string | null }) {
  return (
    <Document title={`${card.name} ${card.number}`} author={card.name} language={card.language}>
      <Page size="A4" style={s.page}>
        {card.format === 'letter' ? (
          <>
            {[99.9, 197.1].map((y) => <View key={y} style={{ position: 'absolute', left: 0, right: 0, top: mm(y), borderTopWidth: 0.8, borderTopColor: FOLD, borderTopStyle: 'dashed' }} />)}
            <Artwork card={card} layout={LETTER} link={link} />
          </>
        ) : (
          <View style={{ position: 'absolute', left: mm(30), top: mm(73.5), width: mm(150), height: mm(150), borderWidth: 0.8, borderColor: FOLD, borderStyle: 'dashed' }}>
            <Artwork card={card} layout={CARD} link={link} />
          </View>
        )}
        {card.mark && <Text style={[s.sample, { fontSize: card.mark.length > 6 ? 118 : 170 }]}>{card.mark}</Text>}
      </Page>
    </Document>
  )
}
