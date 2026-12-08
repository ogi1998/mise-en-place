import type { ChipTone } from '@/components/ui/Chip'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import type { Event, EventKind } from '@/services/manager/events/types'

export const KINDS: Record<EventKind, { label: string; tone: ChipTone }> = {
  restaurant: { label: 'Restaurant event', tone: 'seat' },
  standalone: { label: 'Event on its own', tone: 'info' },
  package: { label: 'Package', tone: 'neutral' },
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

type Display = { date: (value: string) => string }

/** 'Thu, Fri · 1 Nov 2026 – 30 Nov 2026 · up to 3 a day' */
export function packageDays(event: Event, display: Display): string {
  return [
    event.weekdays.map((day) => WEEKDAYS[day - 1]).join(', '),
    event.valid_from && event.valid_until && `${display.date(event.valid_from)} – ${display.date(event.valid_until)}`,
    event.daily_limit && `up to ${event.daily_limit} a day`,
  ].filter(Boolean).join(' · ')
}

/** '€95.00 per menu · 7 courses', '€180.00 for 2 people' */
export function priceLabel(event: Event): string {
  if (event.price_mode === 'free') return 'Free'
  if (event.price_cents === null) return 'Price to come'
  if (event.kind === 'package') return `${formatMoney(event.price_cents / 100, 'en')} ${EVENT_TEXTS.en.forPeople(event.people_per_package)}`
  const price = `${formatMoney(event.price_cents / 100, 'en')} per ${event.price_mode}`
  return event.courses ? `${price} · ${plural(event.courses, 'course')}` : price
}
