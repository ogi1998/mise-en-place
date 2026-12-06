'use client'

import Image from 'next/image'
import { useSyncExternalStore } from 'react'
import { cn } from '@/components/ui/cn'
import { qrBitmap, qrSize } from '@/lib/payments/qr-image'
import { upnQrModules, type UpnPayment } from '@/lib/payments/upn-qr'

// White border the standard asks for, in modules (the small squares).
const BORDER = 4

function onPixelRatioChange(callback: () => void) {
  // Zooming or moving the window to another screen also fires "resize".
  window.addEventListener('resize', callback)
  return () => window.removeEventListener('resize', callback)
}

/**
 * Always black on white, also in dark mode: many banking apps can't read inverted codes.
 *
 * Every module must be a whole number of screen pixels. Otherwise some are wider than others and banking apps fail
 * to read the code (#101). So this is a bitmap with one pixel per module, enlarged without smoothing
 * (image-rendering: pixelated) to a size that fits the screen. Don't scale it or give it a width or a CSS border.
 */
export default function UpnQrCode({ payment, className }: { payment: UpnPayment; className?: string }) {
  const pixelRatio = useSyncExternalStore(onPixelRatioChange, () => window.devicePixelRatio, () => 1)
  const modules = upnQrModules(payment)
  const size = modules.length + 2 * BORDER
  const side = qrSize(size, pixelRatio)

  return (
    <Image
      src={qrBitmap(modules, BORDER)}
      alt="UPN QR"
      unoptimized
      width={size}
      height={size}
      style={{ width: side, height: side, imageRendering: 'pixelated' }}
      className={cn('max-w-none shrink-0', className)}
    />
  )
}
