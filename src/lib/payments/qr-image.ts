// Wanted width of one module in CSS pixels: about 4.5–5.5 cm for the whole code on a screen. The standard prints it
// at 3.6 cm, so this is easy to scan without filling the page.
const MODULE_PX = 2.3

/**
 * Width of a QR code in CSS pixels, so that each module covers a whole number of real screen pixels.
 * `pixelRatio` is window.devicePixelRatio: 1.25 for Windows at 125 %, 2 or 3 on phones.
 */
export function qrSize(modules: number, pixelRatio: number): number {
  const screenPixels = Math.max(2, Math.round(MODULE_PX * pixelRatio))
  return (modules * screenPixels) / pixelRatio
}

/** The QR code as a black and white BMP data URL with one pixel per module and a white border. About 1.5 kB. */
export function qrBitmap(modules: boolean[][], border: number): string {
  const size = modules.length + 2 * border
  const rowBytes = Math.ceil(size / 32) * 4 // rows are padded to 4 bytes
  const header = 14 + 40 + 8 // file header, info header, two colours
  const bytes = new Uint8Array(header + rowBytes * size)
  const view = new DataView(bytes.buffer)

  view.setUint16(0, 0x424d) // "BM"
  view.setUint32(2, bytes.length, true)
  view.setUint32(10, header, true)
  view.setUint32(14, 40, true)
  view.setInt32(18, size, true)
  view.setInt32(22, size, true)
  view.setUint16(26, 1, true) // planes
  view.setUint16(28, 1, true) // bits per pixel
  view.setUint32(34, rowBytes * size, true)
  view.setUint32(46, 2, true) // colours: 0 = white, 1 = black (already zero)
  view.setUint32(54, 0x00ffffff, true)

  modules.forEach((row, y) => {
    const offset = header + (size - 1 - (y + border)) * rowBytes // BMP starts with the bottom row
    row.forEach((dark, x) => {
      const column = x + border
      if (dark) bytes[offset + (column >> 3)] |= 0x80 >> (column & 7)
    })
  })

  return `data:image/bmp;base64,${btoa(String.fromCharCode(...bytes))}`
}
