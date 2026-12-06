import type { Metadata } from 'next'
import { Barlow_Condensed, Barlow_Semi_Condensed, Geist } from 'next/font/google'
import './globals.css'

// latin-ext is required: without it č, š and ž fall back to another font.
const geist = Geist({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-geist',
})

// Guest pages only, so don't preload them in the staff app.
const barlow = Barlow_Condensed({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-barlow',
  preload: false,
})

const barlowSemi = Barlow_Semi_Condensed({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-barlow-semi',
  preload: false,
})

export const metadata: Metadata = {
  title: 'Mise en Place',
  description: 'Restaurant Management Platform',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${geist.variable} ${barlow.variable} ${barlowSemi.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
