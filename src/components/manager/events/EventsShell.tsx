'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { Figure } from '@/components/manager/ui/Tile'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import Segmented from '@/components/ui/Segmented'
import { dateOf, formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/i18n/languages'
import { eventsInTab, eventStatus, eventTab, upcomingSummary, type EventTab } from '@/services/manager/events/status'
import type { EventKind, EventWithTotals } from '@/services/manager/events/types'
import type { ServiceArea } from '@/services/manager/settings/service-areas/types'
import EventModal from './EventModal'
import EventRow from './EventRow'

type Props = {
  events: EventWithTotals[]
  restaurantId: string
  areas: ServiceArea[]
  openId: string | null
  /** The server's clock, so the first render is the same in the browser. */
  initialNow: string
}

const TABS: { value: EventTab; label: string; empty: string }[] = [
  { value: 'upcoming', label: 'Upcoming', empty: 'No upcoming events here.' },
  { value: 'drafts', label: 'Drafts', empty: 'No drafts here.' },
  { value: 'past', label: 'Past', empty: 'No past or cancelled events here.' },
]

const KINDS: { value: EventKind | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'restaurant', label: 'Restaurant events' },
  { value: 'standalone', label: 'Events on their own' },
  { value: 'package', label: 'Packages' },
]

export default function EventsShell({ events, restaurantId, areas, openId, initialNow }: Props) {
  const router = useRouter()
  const [now, setNow] = useState(() => new Date(initialNow))
  const [form, setForm] = useState<{ event?: EventWithTotals } | null>(() => {
    const event = events.find((e) => e.id === openId)
    return event ? { event } : null
  })
  const [tab, setTab] = useState<EventTab>(() => (form?.event ? eventTab(eventStatus(form.event, now)) : 'upcoming'))
  const [kind, setKind] = useState<EventKind | 'all'>('all')

  // Events move to Closed and Past by themselves, also on a page that stays open.
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(timer)
  }, [])

  const inTab = eventsInTab(events, tab, now)
  const groups = groupByMonth(inTab.filter((event) => kind === 'all' || event.kind === kind))

  function saved() {
    setForm(null)
    router.refresh()
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-tight text-ink">Events</h1>
          <p className="mt-1 text-ui text-muted">Everything you offer beyond the daily menu.</p>
        </div>
        <Button variant="primary" onClick={() => setForm({})}><Plus size={16} aria-hidden /> New event</Button>
      </header>

      <Figures events={events} now={now} />

      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div role="group" aria-label="Kind" className="flex flex-wrap gap-1.5">
          {KINDS.map(({ value, label }) => (
            <FilterChip key={value} pressed={kind === value} onClick={() => setKind(value)}>
              {label}
              <span className="text-label text-quiet tabular-nums">{value === 'all' ? inTab.length : inTab.filter((event) => event.kind === value).length}</span>
            </FilterChip>
          ))}
        </div>
        <Segmented label="When" value={tab} options={TABS} onChange={setTab} />
      </div>

      {groups.length === 0 && (
        <p className="rounded-card border border-dashed border-line-strong p-8 text-center text-ui text-muted">{TABS.find(({ value }) => value === tab)?.empty}</p>
      )}
      {groups.map(({ label, items }) => (
        <section key={label} aria-label={label} className="flex flex-col gap-2">
          <h2 className="text-ui font-semibold text-muted">{label}</h2>
          {items.map((event) => <EventRow key={event.id} event={event} status={eventStatus(event, now)} onOpen={() => setForm({ event })} />)}
        </section>
      ))}

      {form && (
        <EventModal restaurantId={restaurantId} event={form.event} areas={areas} onClose={() => setForm(null)} onSaved={saved} />
      )}
    </div>
  )
}

/** Keeps the order of the events. */
function groupByMonth(events: EventWithTotals[]) {
  const groups: { label: string; items: EventWithTotals[] }[] = []
  for (const event of events) {
    const label = event.date
      ? formatDate(event.date, 'en-GB', { month: 'long', year: 'numeric' })
      : event.kind === 'package' ? 'Packages' : 'No date yet'
    const group = groups.find((g) => g.label === label)
    if (group) group.items.push(event)
    else groups.push({ label, items: [event] })
  }
  return groups
}

function Figures({ events, now }: { events: EventWithTotals[]; now: Date }) {
  const { upcoming, taken, waiting, capacity, paidCents, unpaidCents } = upcomingSummary(events, now)
  const next = upcoming[0]

  return (
    <section aria-label="Upcoming events in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure
        label="Upcoming"
        value={upcoming.length}
        unit={upcoming.length === 1 ? 'event' : 'events'}
        note={next?.date ? `Next: ${next.name} ${inDays(next.date, now)}` : 'Nothing planned'}
      />
      <Figure
        label="Places taken"
        value={taken}
        unit={capacity ? `of ${capacity}` : undefined}
        note={capacity ? `${Math.round((taken / capacity) * 100)}% of all places` : upcoming.length ? 'Not every event has a limit' : undefined}
      />
      <Figure
        label="Paid"
        value={formatMoney(paidCents / 100, 'en')}
        note={unpaidCents ? `${formatMoney(unpaidCents / 100, 'en')} awaiting payment` : 'Nothing awaiting payment'}
      />
      <Figure
        label="Waiting list"
        value={waiting}
        unit={waiting === 1 ? 'place' : 'places'}
        note={upcoming.filter((event) => event.waiting > 0).map((event) => `${event.name} ${event.waiting}`).join(' · ') || 'Nobody is waiting'}
      />
    </section>
  )
}

function inDays(date: string, now: Date): string {
  const days = Math.round((Date.parse(date) - Date.parse(dateOf(now))) / 86_400_000)
  if (days <= 0) return 'today'
  return days === 1 ? 'tomorrow' : `in ${days} days`
}
