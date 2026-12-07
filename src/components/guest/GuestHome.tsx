'use client'

import Link from 'next/link'
import { ArrowUpRight, Gift, MapPin } from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { formatDate } from '@/lib/dates'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import type { Theme } from '@/lib/ui-preferences'
import { eventWords, shorten, type GuestEvent } from '@/services/guest/events/view'

type Props = {
  slug: string
  restaurant: GuestRestaurant
  events: GuestEvent[]
  hasVouchers: boolean
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

const BUTTON = 'flex min-h-14 items-center justify-between gap-3 rounded-[14px] px-5 text-[17px] font-semibold transition-[background-color,opacity] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

/** Where a link from Instagram, Google or the website lands: the next events and every way to book. */
export default function GuestHome({ slug, restaurant, events, hasVouchers, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const t = GUEST_HOME_TEXTS[language]
  const town = [restaurant.postal_code, restaurant.city].filter(Boolean).join(' ')
  const place = [restaurant.address, town].filter(Boolean).join(', ')

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      {/* On phones the card comes first, as in the design. */}
      <div className={events.length ? 'grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-12' : 'mx-auto w-full max-w-[440px]'}>
        <section aria-label={restaurant.name} className="overflow-hidden rounded-3xl border border-line-strong bg-panel shadow-raised lg:sticky lg:top-6 lg:col-start-2 lg:row-start-1">
          <div className="flex flex-col gap-3 p-5 md:p-7">
            <h1 className="mb-2 font-display text-[30px] leading-[1.05] font-semibold break-words uppercase md:text-[34px]">{restaurant.name}</h1>
            <Link href={`/widget/${slug}?lang=${language}`} className={`${BUTTON} bg-primary text-on-primary hover:opacity-90`}>
              {t.book_table} <ArrowUpRight size={20} aria-hidden />
            </Link>
            {hasVouchers && (
              <Link href={`/vouchers/${slug}?lang=${language}`} className={`${BUTTON} border border-line-strong hover:bg-hover`}>
                {t.vouchers} <Gift size={20} aria-hidden />
              </Link>
            )}
          </div>
          {place && (
            <div className="flex gap-3 border-t border-line px-5 py-5 md:px-7">
              <MapPin size={20} className="mt-0.5 shrink-0 text-muted" aria-hidden />
              <div className="min-w-0">
                <p className="break-words">{place}</p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${restaurant.name}, ${place}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-title font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  {t.directions} <ArrowUpRight size={16} aria-hidden />
                </a>
              </div>
            </div>
          )}
        </section>

        {events.length > 0 && (
          <div className="lg:col-start-1 lg:row-start-1">
            <p className="font-display text-[30px] leading-tight font-semibold uppercase md:text-[40px]">{t.choose}</p>
            <section aria-labelledby="events-title">
              <h2 id="events-title" className="mt-6 mb-3 text-title font-semibold tracking-[0.14em] text-quiet uppercase">{t.events}</h2>
              <ul className="flex flex-col gap-2.5">
                {events.map((event) => <EventRow key={event.id} event={event} language={language} />)}
              </ul>
            </section>
          </div>
        )}
      </div>
    </GuestShell>
  )
}

/** Opens the event's booking page from #58 on. */
function EventRow({ event, language }: { event: GuestEvent; language: Language }) {
  const t = GUEST_HOME_TEXTS[language]
  const e = EVENT_TEXTS[language]
  const { name, label, text } = eventWords(event, language)
  const places = event.state === 'open'
    ? event.kind === 'standalone' && event.placesLeft !== null && t.left(event.placesLeft)
    : t[event.state]

  return (
    <li className="flex flex-col gap-1.5 rounded-[18px] border border-line-strong bg-surface p-4 md:px-[22px] md:py-[18px]">
      {label && <p className="text-ui font-medium text-muted">{label}</p>}
      <h3 className="font-display text-[22px] leading-[1.15] font-semibold break-words">{name}</h3>
      {text && <p className="text-title break-words text-muted">{shorten(text, 120)}</p>}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-title tabular-nums">
        <span className="inline-flex min-h-[30px] items-center rounded-full bg-control px-3 font-semibold">
          {formatDate(event.date, LOCALES[language], { weekday: 'short', day: 'numeric', month: 'long' })} · {event.time}
        </span>
        {event.price_mode === 'free'
          ? <span className="font-semibold">{e.freeEntry}</span>
          : event.price_cents !== null && (
            <span><strong className="font-semibold">{formatMoney(event.price_cents / 100, language)}</strong> <span className="text-muted">{event.price_mode === 'menu' ? e.perMenu : e.perPerson}</span></span>
          )}
        {places && <span className={event.state === 'open' ? 'text-muted' : 'rounded-chip bg-wait-bg px-2.5 py-1 font-semibold text-wait'}>{places}</span>}
      </div>
    </li>
  )
}
