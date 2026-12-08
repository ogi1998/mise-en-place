'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Package, UtensilsCrossed, Wine, type LucideIcon } from 'lucide-react'
import type { GuestLimits } from '@/services/bookings/guest-limit'
import { newEvent } from '@/services/manager/events/form'
import type { EventKind } from '@/services/manager/events/types'
import EventForm from './EventForm'

const KINDS: { kind: EventKind; icon: LucideIcon; title: string; text: string }[] = [
  { kind: 'restaurant', icon: UtensilsCrossed, title: 'Restaurant event', text: 'The restaurant itself is the event, e.g. New Year’s Eve. No normal table booking meanwhile.' },
  { kind: 'standalone', icon: Wine, title: 'Event on its own', text: 'A tasting or a workshop with its own places. Table booking goes on as usual.' },
  { kind: 'package', icon: Package, title: 'Package', text: 'An offer guests add to a table booking, e.g. dinner and a night on Thursdays.' },
]

/** First the kind, which decides the fields and their defaults; then the form. */
export default function NewEvent({ today, marks, limits }: { today: string; marks: Record<string, string[]>; limits: GuestLimits }) {
  const [kind, setKind] = useState<EventKind | null>(null)
  if (kind) return <EventForm initial={newEvent(kind, today, limits)} saved={null} today={today} marks={marks} limits={limits} />

  return (
    <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 py-8 text-center md:py-12">
      <h1 className="text-[22px] font-semibold tracking-tight text-ink">What are you planning?</h1>
      <div className="grid w-full gap-4 md:grid-cols-3">
        {KINDS.map(({ kind: value, icon: Icon, title, text }) => (
          <button
            key={value}
            type="button"
            onClick={() => setKind(value)}
            className="flex cursor-pointer flex-col items-start gap-2.5 rounded-card bg-surface p-6 text-left transition-colors hover:bg-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:min-h-[200px]"
          >
            <Icon size={36} strokeWidth={1.5} className="text-muted" aria-hidden />
            <span className="text-heading font-semibold tracking-tight text-ink">{title}</span>
            <span className="text-ui text-muted">{text}</span>
          </button>
        ))}
      </div>
      <Link href="/events" className="text-ui text-muted hover:text-ink">Back to events</Link>
    </div>
  )
}
