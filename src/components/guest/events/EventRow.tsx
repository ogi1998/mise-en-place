import Link from 'next/link'
import { formatDate } from '@/lib/dates'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { eventWords, shorten, type GuestEvent } from '@/services/guest/events/view'

export const eventPath = (slug: string, id: string, language: Language) => `/r/${slug}/events/${id}?lang=${language}`

type Props = { slug: string; event: GuestEvent; language: Language; /** Also for restaurant events, where guests are choosing a date. */ showsPlaces?: boolean }

/** One event in a list; opens its own page. */
export default function EventRow({ slug, event, language, showsPlaces = event.kind === 'standalone' }: Props) {
  const t = GUEST_HOME_TEXTS[language]
  const { name, label, text } = eventWords(event, language)
  const places = event.state === 'open'
    ? showsPlaces && event.placesLeft !== null && t.left(event.placesLeft)
    : t[event.state]

  return (
    <li>
      <Link
        href={eventPath(slug, event.id, language)}
        className="flex flex-col gap-1.5 rounded-[18px] border border-line-strong bg-surface p-4 transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:px-[22px] md:py-[18px]"
      >
        {label && <p className="text-ui font-medium text-muted">{label}</p>}
        <h3 className="font-display text-[22px] leading-[1.15] font-semibold break-words">{name}</h3>
        {text && <p className="text-title break-words text-muted">{shorten(text, 120)}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-title tabular-nums">
          <span className="inline-flex min-h-[30px] items-center rounded-full bg-control px-3 font-semibold">
            {formatDate(event.date, LOCALES[language], { weekday: 'short', day: 'numeric', month: 'long' })} · {event.time}
          </span>
          <EventPrice event={event} language={language} />
          {places && <span className={event.state === 'open' ? 'text-muted' : 'rounded-chip bg-wait-bg px-2.5 py-1 font-semibold text-wait'}>{places}</span>}
        </div>
      </Link>
    </li>
  )
}

/** '45,00 € na osebo' or 'Vstop prost' */
export function EventPrice({ event, language }: { event: Pick<GuestEvent, 'price_mode' | 'price_cents'>; language: Language }) {
  const e = EVENT_TEXTS[language]
  if (event.price_mode === 'free') return <span className="font-semibold">{e.freeEntry}</span>
  if (event.price_cents === null) return null
  return (
    <span>
      <strong className="font-semibold">{formatMoney(event.price_cents / 100, language)}</strong>{' '}
      <span className="text-muted">{event.price_mode === 'menu' ? e.perMenu : e.perPerson}</span>
    </span>
  )
}
