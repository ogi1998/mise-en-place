import { dayEnd, instantAtMinutes } from '@/lib/dates'
import { eventMinutes } from '@/services/guest/table/times'
import type { EventWithTotals } from './types'

export type EventStatus = 'cancelled' | 'past' | 'draft' | 'full' | 'closed' | 'open'
export type EventTab = 'upcoming' | 'drafts' | 'past'

type StatusFields = Pick<
  EventWithTotals,
  'kind' | 'status' | 'date' | 'time_start' | 'time_end' | 'valid_until' | 'capacity' | 'signups_closed' | 'closes_hours' | 'taken'
>

/** When it starts and ends; empty for what isn't set. A package has no start, it ends with its last day. */
export function eventPeriod(event: Pick<StatusFields, 'kind' | 'date' | 'time_start' | 'time_end' | 'valid_until'>): { start: Date | null; end: Date | null } {
  if (event.kind === 'package') return { start: null, end: event.valid_until ? dayEnd(event.valid_until) : null }
  const minutes = eventMinutes(event.time_start, event.time_end)
  if (!event.date || !minutes) return { start: null, end: event.date ? dayEnd(event.date) : null }
  return { start: instantAtMinutes(event.date, minutes.startMin), end: instantAtMinutes(event.date, minutes.endMin) }
}

/** Never stored, always worked out. The first match wins, so the order of the lines is the rule (#52). */
export function eventStatus(event: StatusFields, now: Date): EventStatus {
  const { start, end } = eventPeriod(event)
  if (event.status === 'cancelled') return 'cancelled'
  if (end && end <= now) return 'past'
  if (event.status === 'draft') return 'draft'
  if (event.signups_closed || (event.capacity !== null && event.taken >= event.capacity)) return 'full'
  if (start && start.getTime() - event.closes_hours * 3_600_000 <= now.getTime()) return 'closed'
  return 'open'
}

/** Can't be changed any more. A draft whose day has passed can: it only needs a new date. */
export function isEventLocked(event: StatusFields, now: Date): boolean {
  return event.status === 'cancelled' || (event.status === 'published' && eventStatus(event, now) === 'past')
}

export function eventTab(status: EventStatus): EventTab {
  if (status === 'draft') return 'drafts'
  return status === 'past' || status === 'cancelled' ? 'past' : 'upcoming'
}

/** Soonest first, past ones latest first. Without a date (packages, unfinished drafts) at the end. */
export function eventsInTab(events: EventWithTotals[], tab: EventTab, now: Date): EventWithTotals[] {
  const when = (event: EventWithTotals) => (event.date ? `${event.date} ${event.time_start ?? ''}` : '')
  return events
    .filter((event) => eventTab(eventStatus(event, now)) === tab)
    .sort((a, b) => {
      const [x, y] = [when(a), when(b)]
      if (!x || !y) return Number(!x) - Number(!y) || a.name.localeCompare(b.name)
      return tab === 'past' ? y.localeCompare(x) : x.localeCompare(y)
    })
}

/** The numbers on the events page and on Home. Packages are sold with table bookings and don't count here. */
export function upcomingSummary(events: EventWithTotals[], now: Date) {
  const upcoming = eventsInTab(events, 'upcoming', now).filter((event) => event.kind !== 'package')
  const sum = (pick: (event: EventWithTotals) => number) => upcoming.reduce((total, event) => total + pick(event), 0)
  return {
    upcoming,
    taken: sum((event) => event.taken),
    waiting: sum((event) => event.waiting),
    paidCents: sum((event) => event.paid_cents),
    unpaidCents: sum((event) => event.unpaid_cents),
    /** null when an event has no limit: then "of how many" makes no sense. */
    capacity: upcoming.length && upcoming.every((event) => event.capacity !== null) ? sum((event) => event.capacity ?? 0) : null,
  }
}
