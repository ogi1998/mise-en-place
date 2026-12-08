import { formatDate } from '@/lib/dates'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney, LOCALES } from '@/lib/i18n/languages'
import type { EventInput } from '@/schemas/manager/events'

const day = (date: string, options: Intl.DateTimeFormatOptions) => formatDate(date, LOCALES.sl, options)

/** Roughly what guests will see, in Slovenian. The real guest page is #57 and #58. */
export default function EventPreview({ event, picture }: { event: EventInput; picture: string | null }) {
  const { sl } = EVENT_TEXTS
  const isPackage = event.kind === 'package'
  const isFree = !isPackage && event.price_mode === 'free'
  const isMenu = !isPackage && event.price_mode === 'menu'

  const facts = [
    isPackage
      ? event.valid_from && event.valid_until && `${day(event.valid_from, { day: 'numeric', month: 'numeric' })} – ${day(event.valid_until, { day: 'numeric', month: 'numeric', year: 'numeric' })}`
      : event.date && [day(event.date, { weekday: 'short', day: 'numeric', month: 'long' }), event.time_start].filter(Boolean).join(' · '),
    isFree ? sl.freeEntry : event.price_cents ? `${formatMoney(event.price_cents / 100, 'sl')} ${isPackage ? sl.forPeople(event.people_per_package) : isMenu ? sl.perMenu : sl.perPerson}` : null,
    isMenu && event.courses ? sl.courses(event.courses) : null,
  ].filter((fact) => !!fact)

  return (
    <section aria-label="How guests see it" lang="sl" className="theme-dark overflow-hidden rounded-card bg-panel text-ink shadow-raised">
      {/* eslint-disable-next-line @next/next/no-img-element -- a file from Supabase storage, shown small */}
      {picture && <img src={picture} alt="" className="aspect-[16/10] w-full object-cover" />}
      <div className="flex flex-col gap-2.5 p-5">
        <p className="text-[11px] tracking-[0.08em] text-muted uppercase">{event.texts.sl.label.trim() || sl.label[event.kind]}</p>
        <p className="text-[22px] leading-tight font-semibold tracking-tight break-words">{event.name.trim() || '…'}</p>
        {event.texts.sl.text.trim() && <p className="line-clamp-6 text-ui break-words whitespace-pre-wrap text-muted">{event.texts.sl.text.trim()}</p>}
        {isPackage && event.texts.sl.included.trim() && <p className="line-clamp-6 text-ui break-words whitespace-pre-wrap">{event.texts.sl.included.trim()}</p>}
        <ul className="flex flex-wrap gap-1.5">
          {facts.map((fact) => <li key={fact} className="rounded-full bg-control px-2.5 py-1 text-label tabular-nums">{fact}</li>)}
        </ul>
        {!isPackage && <p aria-hidden className="mt-1.5 flex h-11 items-center justify-center rounded-full bg-primary text-sm font-semibold text-on-primary">{isFree ? sl.signUp : sl.book}</p>}
      </div>
    </section>
  )
}
