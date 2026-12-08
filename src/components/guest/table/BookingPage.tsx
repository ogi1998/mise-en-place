'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, Clock, X, type LucideIcon } from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import { cn } from '@/components/ui/cn'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import type { AreaWish } from '@/lib/bookings'
import { formatDate, formatTime } from '@/lib/dates'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { packageWords, type GuestPackage, type packagePayment } from '@/lib/packages'
import type { Payee } from '@/lib/payments/bank-transfer'
import type { Theme } from '@/lib/ui-preferences'
import type { BookingView } from '@/services/guest/table/booking-view'
import { CallUs } from './TablePage'

type Props = {
  slug: string
  token: string
  restaurant: GuestRestaurant
  view: BookingView
  booking: { number: string; date: string; startTime: string; party: number; area: AreaWish | null; email: string | null }
  ordered: (Pick<GuestPackage, 'name' | 'texts'> & { count: number; cents: number; isPaid: boolean }) | null
  /** Only while the booking waits for the payment. `payee` null: the restaurant removed its bank details. */
  payment: { payee: Payee | null; payerName: string; details: ReturnType<typeof packagePayment> } | null
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

const MARKS: Record<BookingView['state'], { icon: LucideIcon; className: string }> = {
  requested: { icon: Clock, className: 'bg-wait-bg text-wait' },
  awaiting_payment: { icon: Clock, className: 'bg-wait-bg text-wait' },
  confirmed: { icon: Check, className: 'bg-ok-bg text-ok' },
  unpaid: { icon: X, className: 'bg-control text-muted' },
  declined: { icon: X, className: 'bg-control text-muted' },
  cancelled: { icon: X, className: 'bg-control text-muted' },
  over: { icon: Check, className: 'bg-control text-muted' },
}

const PILL = 'inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line-strong px-5 text-title font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-45'

/** The guest's private link: the thank-you right after booking, and later where the booking stands. */
export default function BookingPage({ slug, token, restaurant, view, booking, ordered, payment, languages, initialLanguage, initialTheme }: Props) {
  const router = useRouter()
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const [asks, setAsks] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [isCancelled, setIsCancelled] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)
  const t = TABLE_TEXTS[language]
  const words = BOOKING_TEXTS[language]
  const { state, canCancel } = isCancelled ? { state: 'cancelled' as const, canCancel: false } : view
  const Mark = MARKS[state]
  const isOn = state === 'requested' || state === 'awaiting_payment' || state === 'confirmed'

  const rows: [string, string | null][] = [
    [t.number, booking.number],
    [t.date.title, formatDate(booking.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    [t.time.title, formatTime(booking.startTime)],
    [t.party.title, String(booking.party)],
    [t.area.title, booking.area && words.areas[booking.area]],
    [t.package.title, ordered && `${ordered.count} × ${packageWords(ordered, language).name}`],
    [t.package_total, ordered && `${formatMoney(ordered.cents / 100, language)}${ordered.isPaid ? ` · ${t.paid}` : ''}`],
  ]

  async function cancel() {
    setIsCancelling(true)
    setHasFailed(false)
    const response = await fetch(`/api/widget/bookings/${token}/cancel`, { method: 'POST' }).catch(() => null)
    setIsCancelling(false)
    if (response?.ok) return setIsCancelled(true)
    setHasFailed(true)
    setAsks(false)
    // Staff changed it in the meantime: show how it is now.
    if (response?.status === 409) router.refresh()
  }

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 text-center md:pt-6">
        <span className={cn('mb-1 flex size-[72px] items-center justify-center rounded-full', Mark.className)}><Mark.icon size={32} aria-hidden /></span>
        <div role="status" className="flex flex-col gap-3">
          <h1 className="font-display text-[32px] leading-tight font-semibold text-balance md:text-[40px]">{t.view[state].title}</h1>
          <p className="text-balance text-muted">{t.view[state].text}</p>
        </div>
        {state === 'requested' && booking.email && <p className="font-medium break-words">{t.answer_to(booking.email)}</p>}

        <dl className="mt-4 w-full rounded-card border border-line-strong bg-surface px-5 py-2 text-left">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-t border-line py-2.5 first:border-t-0">
              <dt className="text-muted">{label}</dt>
              <dd className="text-right font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {state === 'awaiting_payment' && payment && (
          <div className="mt-2 w-full">
            {payment.payee
              ? <BankTransferBlock payee={payment.payee} {...payment.details} payerName={payment.payerName} language={language} />
              : <p className="rounded-card border border-line-strong p-4 text-muted">{EMAIL_TEXTS[language].bank_later}</p>}
          </div>
        )}
        {isOn && <p className="mt-1 text-title text-balance text-quiet">{t.hold} {canCancel && t.keep_link}</p>}
        {(state === 'declined' || state === 'unpaid') && <CallUs phone={restaurant.phone} label={t.call} />}
        {hasFailed && <div role="alert" className="w-full rounded-card bg-wait-bg px-4 py-3 font-medium text-wait"><p>{t.cancel_failed}</p><CallUs phone={restaurant.phone} label={t.call} /></div>}

        {canCancel && asks && (
          <div className="mt-2 w-full rounded-card border border-line-strong p-5">
            <p className="font-medium text-balance">{t.cancel_question}</p>
            {ordered?.isPaid && <p className="mt-2 text-balance text-muted">{t.cancel_paid}</p>}
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button type="button" disabled={isCancelling} onClick={() => setAsks(false)} className={PILL}>{t.cancel_no}</button>
              <button type="button" disabled={isCancelling} onClick={cancel} className={cn(PILL, 'border-transparent bg-risk-bg text-risk hover:bg-risk-bg hover:opacity-85')}>{isCancelling ? t.cancelling : t.cancel_yes}</button>
            </div>
          </div>
        )}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {canCancel && !asks && <button type="button" onClick={() => setAsks(true)} className={PILL}>{t.cancel}</button>}
          {!isOn && <Link href={`/r/${slug}/table?lang=${language}`} className={PILL}>{t.new_booking}</Link>}
          <Link href={`/r/${slug}?lang=${language}`} className={PILL}>{t.to_restaurant}</Link>
        </div>
      </div>
    </GuestShell>
  )
}
