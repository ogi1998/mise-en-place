'use client'

import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import { EVENT_BOOKING_TEXTS } from '@/lib/i18n/event-booking'
import type { Language } from '@/lib/i18n/languages'

const ARROW = 'absolute top-1/2 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/55 text-white transition-opacity focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-0'

/** The event's pictures: swipe on phones, arrows on a computer. */
export default function Pictures({ urls, name, language }: { urls: string[]; name: string; language: Language }) {
  const t = EVENT_BOOKING_TEXTS[language]
  const strip = useRef<HTMLDivElement>(null)
  const [current, setCurrent] = useState(0)

  function show(index: number) {
    const element = strip.current
    element?.scrollTo({ left: index * element.clientWidth, behavior: 'smooth' })
  }

  return (
    <div role="group" aria-label={name} className="relative overflow-hidden rounded-[22px] bg-control">
      <div
        ref={strip}
        onScroll={({ currentTarget: element }) => setCurrent(Math.round(element.scrollLeft / Math.max(1, element.clientWidth)))}
        className="flex aspect-[4/3] snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {urls.map((url, index) => (
          // eslint-disable-next-line @next/next/no-img-element -- already small, from Supabase storage
          <img key={url} src={url} alt={urls.length > 1 ? `${name}, ${t.picture(index + 1, urls.length)}` : name} loading={index ? 'lazy' : 'eager'} className="h-full w-full shrink-0 snap-center object-cover" />
        ))}
      </div>
      {urls.length > 1 && (
        <>
          <button type="button" aria-label={t.previous} disabled={current === 0} onClick={() => show(current - 1)} className={cn(ARROW, 'left-3')}><ChevronLeft size={20} /></button>
          <button type="button" aria-label={t.next_picture} disabled={current === urls.length - 1} onClick={() => show(current + 1)} className={cn(ARROW, 'right-3')}><ChevronRight size={20} /></button>
          <div aria-hidden className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {urls.map((url, index) => <span key={url} className={cn('size-2 rounded-full shadow-[0_0_4px_rgba(0,0,0,0.6)] transition-colors', index === current ? 'bg-white' : 'bg-white/45')} />)}
          </div>
        </>
      )}
    </div>
  )
}
