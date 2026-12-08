'use client'

import { useState } from 'react'
import Link from 'next/link'
import { BackLink } from '@/components/guest/events/EventsList'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { formatDate } from '@/lib/dates'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { packageWords } from '@/lib/packages'
import type { Theme } from '@/lib/ui-preferences'
import TableSteps, { type TableChoice } from './TableSteps'

type Props = {
  slug: string
  restaurantId: string
  restaurant: GuestRestaurant
  /** Staff can switch online table booking off. */
  isOn: boolean
  /** Days with opening hours, 'YYYY-MM-DD'. Whether the party fits is asked when a day is picked. */
  days: string[]
  /** Those of them with a restaurant event. */
  eventDays: string[]
  today: string
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

/** Booking a table: the steps, and on larger screens what was chosen so far. */
export default function TablePage({ slug, restaurantId, restaurant, isOn, days, eventDays, today, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const [choice, setChoice] = useState<TableChoice>({ party: 2, partyChosen: false, date: null, time: null, area: null, package: null })
  const t = TABLE_TEXTS[language]
  const words = BOOKING_TEXTS[language]

  const summary: [string, string | null][] = [
    [t.party.title, choice.partyChosen ? `${choice.party} ${words.guests(choice.party)}` : null],
    [t.date.title, choice.date && formatDate(choice.date, LOCALES[language], { weekday: 'short', day: 'numeric', month: 'long' })],
    [t.time.title, choice.time],
  ]
  if (choice.area) summary.push([t.area.title, choice.area === 'any' ? t.any_area : words.areas[choice.area]])
  const ordered = choice.package
  if (ordered && ordered !== 'none') {
    summary.push([t.package.title, `${ordered.count} × ${packageWords(ordered.package, language).name}`], [t.package_total, formatMoney((ordered.count * ordered.package.priceCents) / 100, language)])
  }

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <BackLink href={`/r/${slug}?lang=${language}`} label={t.back} />
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[340px_minmax(0,600px)] lg:justify-between lg:gap-16">
        <div className="lg:sticky lg:top-6">
          <h1 className="font-display text-[34px] leading-[1.05] font-semibold md:text-[44px]">{t.title}</h1>
          {isOn && (
            <section aria-label={t.summary} className="mt-6 rounded-card border border-line-strong bg-surface px-5 py-2 max-lg:hidden">
              <dl>
                {summary.map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-4 border-t border-line py-3 first:border-t-0">
                    <dt className="text-muted">{label}</dt>
                    <dd className={value ? 'text-right font-semibold tabular-nums' : 'text-right text-quiet'}>{value ?? t.not_chosen}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
          {isOn && <p className="mt-4 text-title text-quiet max-lg:hidden">{t.hold}</p>}
        </div>

        {isOn && days.length > 0
          ? <TableSteps slug={slug} restaurantId={restaurantId} restaurant={restaurant} days={days} eventDays={eventDays} today={today} language={language} choice={choice} onChoice={setChoice} />
          : (
            <div role="status" className="rounded-card bg-wait-bg px-5 py-4 text-[17px] font-medium text-wait">
              <p>{isOn ? t.no_days : t.off}</p>
              <CallUs phone={restaurant.phone} label={t.call} />
            </div>
          )}
      </div>
    </GuestShell>
  )
}

export function CallUs({ phone, label }: { phone: string | null; label: string }) {
  if (!phone) return null
  return <p>{label} <Link href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="font-semibold whitespace-nowrap underline underline-offset-2">{phone}</Link></p>
}
