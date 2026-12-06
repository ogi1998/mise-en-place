import { upnQrModules, type UpnPayment } from '@/lib/payments/upn-qr'

// White border the standard asks for, in modules.
const BORDER = 4

/** Always black on white, also in dark mode: many banking apps can't read inverted codes. */
export default function UpnQrCode({ payment, className }: { payment: UpnPayment; className?: string }) {
  const modules = upnQrModules(payment)
  const size = modules.length + 2 * BORDER
  const path = modules
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${x + BORDER} ${y + BORDER}h1v1h-1z` : '')))
    .join('')

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="UPN QR" shapeRendering="crispEdges" className={className}>
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  )
}
