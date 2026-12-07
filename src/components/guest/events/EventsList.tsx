'use client'

import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { EVENT_BOOKING_TEXTS } from '@/lib/i18n/event-booking'
import type { Language } from '@/lib/i18n/languages'
import type { Theme } from '@/lib/ui-preferences'
import type { GuestEvent } from '@/services/guest/events/view'
import EventRow from './EventRow'

type Props = { slug: string; restaurant: GuestRestaurant; events: GuestEvent[]; languages: Language[]; initialLanguage: Language; initialTheme: Theme }

/** Every event guests can see; the home page has only the next two. */
export default function EventsList({ slug, restaurant, events, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const t = EVENT_BOOKING_TEXTS[language]

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <div className="mx-auto w-full max-w-[760px]">
        <BackLink href={`/r/${slug}?lang=${language}`} label={t.back} />
        <h1 className="mt-2 mb-5 font-display text-[30px] leading-tight font-semibold uppercase md:text-[40px]">{t.all_events}</h1>
        {events.length === 0 && <p className="text-muted">{t.no_events}</p>}
        <ul className="flex flex-col gap-2.5">
          {events.map((event) => <EventRow key={event.id} slug={slug} event={event} language={language} />)}
        </ul>
      </div>
    </GuestShell>
  )
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="-ml-2 inline-flex min-h-11 items-center gap-2 rounded-field px-2 text-title text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
      <ArrowLeft size={18} aria-hidden /> {label}
    </Link>
  )
}
