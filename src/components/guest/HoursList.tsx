import { addDays, formatDate } from '@/lib/dates'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import { LOCALES, type Language } from '@/lib/i18n/languages'
import type { PublishedHours, Service } from '@/lib/opening-hours'

const MONDAY = '2024-01-01'

/** The opening hours guests see; staff see the same in Settings › Opening hours. */
export default function HoursList({ hours, language }: { hours: PublishedHours; language: Language }) {
  const t = GUEST_HOME_TEXTS[language]
  const locale = LOCALES[language]
  // Slovenian would have to inflect the month's name.
  const date = (value: string) => formatDate(value, locale, { day: 'numeric', month: language === 'sl' ? 'numeric' : 'long' })
  const weekday = (day: number) => formatDate(addDays(MONDAY, day - 1), locale, { weekday: 'short' })
  const range = <T,>(from: T, to: T, text: (value: T) => string) => (from === to ? text(from) : `${text(from)} – ${text(to)}`)

  return (
    <div className="space-y-3">
      <dl className="space-y-1">
        {hours.week.map(({ from, to, services }) => <Row key={from} days={range(from, to, weekday)} services={services} closed={t.hours_closed} />)}
      </dl>
      {hours.until && <p className="text-muted">{t.hours_until(date(hours.until))}</p>}
      {hours.exceptions.length > 0 && (
        <div className="border-t border-line pt-3">
          <p className="mb-1 font-semibold">{t.hours_exceptions}</p>
          <dl className="space-y-1">
            {hours.exceptions.map(({ from, to, services }) => <Row key={from} days={range(from, to, date)} services={services} closed={t.hours_closed} />)}
          </dl>
        </div>
      )}
    </div>
  )
}

function Row({ days, services, closed }: { days: string; services: Service[]; closed: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{days}</dt>
      <dd className={services.length ? 'text-right tabular-nums' : 'text-right text-muted'}>
        {services.length ? services.map(({ from, to }) => <span key={from} className="block">{from}–{to}</span>) : closed}
      </dd>
    </div>
  )
}
