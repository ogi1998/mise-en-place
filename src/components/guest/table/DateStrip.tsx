'use client'

import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import { formatDate } from '@/lib/dates'
import { LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'

type Props = { days: string[]; /** Marked with a dot. */ eventDays: string[]; today: string; chosen: string | null; language: Language; disabled: boolean; onPick: (date: string) => void }

/** One row of open days: 5 at a time on phones, 7 on larger screens. Swipe, or page with the arrows. */
export default function DateStrip({ days, eventDays, today, chosen, language, disabled, onPick }: Props) {
  const t = TABLE_TEXTS[language]
  const strip = useRef<HTMLDivElement>(null)
  const [ends, setEnds] = useState({ first: true, last: false })
  const part = (date: string, options: Intl.DateTimeFormatOptions) => formatDate(date, LOCALES[language], options).replace(/\.$/, '')

  function update() {
    const element = strip.current
    if (element) setEnds({ first: element.scrollLeft < 4, last: element.scrollLeft + element.clientWidth > element.scrollWidth - 4 })
  }
  useEffect(() => {
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  function page(direction: 1 | -1) {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    strip.current?.scrollBy({ left: direction * (strip.current.clientWidth + 8), behavior: still ? 'auto' : 'smooth' })
  }

  const arrow = 'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-[14px] border border-line-strong bg-surface transition-colors enabled:hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-25'

  return (
    <div>
      <div className="mb-3 flex justify-end gap-2">
        <button type="button" aria-label={t.earlier} disabled={ends.first} onClick={() => page(-1)} className={arrow}><ChevronLeft size={20} /></button>
        <button type="button" aria-label={t.later} disabled={ends.last} onClick={() => page(1)} className={arrow}><ChevronRight size={20} /></button>
      </div>
      <div
        ref={strip}
        role="group"
        aria-label={t.date.title}
        onScroll={update}
        className="grid snap-x snap-mandatory auto-cols-[calc((100%-32px)/5)] grid-flow-col gap-2 overflow-x-auto [scrollbar-width:none] md:auto-cols-[calc((100%-48px)/7)] [&::-webkit-scrollbar]:hidden"
      >
        {days.map((date) => (
          <button
            key={date}
            type="button"
            aria-pressed={date === chosen}
            aria-label={[formatDate(date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' }), eventDays.includes(date) && t.event].filter(Boolean).join(', ')}
            disabled={disabled}
            onClick={() => onPick(date)}
            className={cn(
              'relative flex h-[88px] cursor-pointer snap-start flex-col items-center justify-center gap-1 rounded-[14px] border-2 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-accent disabled:cursor-default',
              date === chosen ? 'border-ink bg-selected' : 'border-line-strong bg-surface hover:bg-hover',
            )}
          >
            <span className="text-label font-semibold tracking-wider text-muted uppercase">{date === today ? t.today : part(date, { weekday: 'short' })}</span>
            <span className="font-display text-[26px] leading-none font-semibold tabular-nums">{Number(date.slice(8))}</span>
            <span className="text-label font-semibold tracking-wider text-muted uppercase">{part(date, { month: 'short' })}</span>
            {eventDays.includes(date) && <span aria-hidden className="absolute top-2 right-2 size-1.5 rounded-full bg-gold" />}
          </button>
        ))}
      </div>
    </div>
  )
}
