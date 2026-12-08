import 'server-only'
import { Path, Svg } from '@react-pdf/renderer'

/** Vector squares, so the code is sharp at every size. `border`: squares of white around it, 4 as the standard asks. */
export default function QrCode({ modules, side, border = 4 }: { modules: boolean[][]; side: number; border?: number }) {
  const size = modules.length + 2 * border
  // One strip per run of dark squares: no hairlines between neighbours.
  const strips = modules.flatMap((row, y) => {
    const runs: string[] = []
    for (let x = 0; x < row.length; x++) {
      if (!row[x]) continue
      let end = x
      while (row[end + 1]) end++
      runs.push(`M${x + border} ${y + border}h${end - x + 1}v1h-${end - x + 1}z`)
      x = end
    }
    return runs
  })
  return (
    <Svg viewBox={`0 0 ${size} ${size}`} style={{ width: side, height: side }}>
      <Path d={`M0 0h${size}v${size}h-${size}z`} fill="#ffffff" />
      <Path d={strips.join('')} fill="#000000" />
    </Svg>
  )
}
