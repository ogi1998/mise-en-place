'use client'

import { useState } from 'react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { formatDate, formatTime } from '@/lib/dates'
import { EVENT_BOOKING_TEXTS } from '@/lib/i18n/event-booking'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import { LOCALES, type Language } from '@/lib/i18n/languages'
import type { Theme } from '@/lib/ui-preferences'
import type { BookableEvent } from '@/services/guest/events/booking'
import { eventWords } from '@/services/guest/events/view'
import BookingSteps from './BookingSteps'
import { EventPrice } from './EventRow'
import { BackLink } from './EventsList'
import Pictures from './Pictures'

type Props = { slug: string; restaurant: GuestRestaurant; event: BookableEvent; languages: Language[]; initialLanguage: Language; initialTheme: Theme }

/** One event: what it is on the left, booking on the right. */
export default function EventPage({ slug, restaurant, event: initialEvent, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const [event, setEvent] = useState(initialEvent)
  const [notice, setNotice] = useState('')
  const t = EVENT_BOOKING_TEXTS[language]
  const { name, label, text } = eventWords(event, language)
  const canSignUp = event.offer === 'book' || event.offer === 'wait'

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <BackLink href={`/r/${slug}/events?lang=${language}`} label={t.all_events} />
      <div className="mt-3 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,520px)] lg:gap-16">
        <div className="flex flex-col gap-5 lg:sticky lg:top-6">
          {event.pictures.length > 0 && <Pictures urls={event.pictures} name={name} language={language} />}
          <div>
            {label && <p className="text-title font-semibold tracking-[0.1em] text-quiet uppercase">{label}</p>}
            <h1 className="mt-1 font-display text-[34px] leading-[1.05] font-semibold break-words md:text-[44px]">{name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 tabular-nums">
              <span className="inline-flex min-h-[34px] items-center rounded-full bg-control px-3.5 font-semibold">
                {formatDate(event.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' })} · {event.time}{event.timeEnd && `–${event.timeEnd}`}
              </span>
              <EventPrice event={event} language={language} />
              {event.courses && <span className="text-muted">{EVENT_TEXTS[language].courses(event.courses)}</span>}
              {event.offer === 'book' && event.placesLeft !== null && <span className="text-muted">{GUEST_HOME_TEXTS[language].left(event.placesLeft)}</span>}
            </div>
          </div>
          {text && <p className="break-words whitespace-pre-wrap text-muted">{text}</p>}
          {canSignUp && <p className="text-title text-quiet">{t.deadline(`${formatDate(event.deadline, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long' })}, ${formatTime(event.deadline)}`)}</p>}
        </div>

        {canSignUp
          ? <BookingSteps event={event} restaurantName={restaurant.name} language={language} onChanged={(changed, message) => { setEvent(changed); setNotice(message) }} />
          : <p role="status" className="rounded-card bg-wait-bg px-5 py-4 text-[17px] font-medium text-wait">{notice || t[event.offer as 'full' | 'closed' | 'contact']}</p>}
      </div>
    </GuestShell>
  )
}
