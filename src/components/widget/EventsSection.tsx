'use client'

import Link from 'next/link'
import { eventPath } from '@/components/guest/events/EventRow'
import type { WidgetEvent } from '@/services/widget/types'
import { formatDate } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { LOCALES, type Language } from '@/lib/i18n/languages'

type Props = {
  events: WidgetEvent[]
  slug: string
  language: Language
}

function formatEventDate(date: string, language: Language): string {
  return formatDate(date, LOCALES[language], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function toHHMM(t: string): string {
  return t ? t.slice(0, 5) : ''
}

export default function EventsSection({ events, slug, language }: Props) {
  const t = BOOKING_TEXTS[language]
  if (events.length === 0) return null

  return (
    <div className="mb-8">
      <h2 className="text-xs font-semibold uppercase tracking-widest text-[#a09880] mb-3 text-center">
        {t.events_title}
      </h2>
      <div className="space-y-3">
        {events.map(event => (
          <div
            key={event.id}
            className="bg-white rounded-2xl border border-[#e8e4dc] overflow-hidden shadow-sm"
          >
            {event.pictures[0] && (
              <div className="h-36 w-full overflow-hidden">
                <img src={event.pictures[0]} alt={event.name} className="w-full h-full object-cover" />
              </div>
            )}
            <div className="flex items-center justify-between px-4 py-3 gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1a1a18] truncate">{event.name}</p>
                <p className="text-xs text-[#7a7060] mt-0.5">
                  {formatEventDate(event.date, language)} · {toHHMM(event.time_start)}–{toHHMM(event.time_end)}
                  {event.capacity ? ` · ${t.events_seats(event.capacity)}` : ''}
                </p>
              </div>
              <Link
                href={eventPath(slug, event.id, language)}
                className="shrink-0 px-3 py-1.5 text-xs font-medium bg-[#1a1a18] text-[#f5f0e8] rounded-full hover:bg-[#2a2a26] transition-colors"
              >
                {t.events_book}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
