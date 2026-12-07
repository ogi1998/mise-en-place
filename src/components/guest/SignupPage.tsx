'use client'

import Link from 'next/link'
import { Check, Clock, X, type LucideIcon } from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import { cn } from '@/components/ui/cn'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { formatDate } from '@/lib/dates'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { SIGNUP_TEXTS } from '@/lib/i18n/signup'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import type { Theme } from '@/lib/ui-preferences'
import type { SignupView } from '@/services/guest/events/signup-view'
import { eventWords } from '@/services/guest/events/view'

type Props = {
  slug: string
  restaurant: GuestRestaurant
  view: SignupView
  payee: Payee | null
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

const MARKS: Record<'ok' | 'wait' | 'off', { icon: LucideIcon; className: string }> = {
  ok: { icon: Check, className: 'bg-ok-bg text-ok' },
  wait: { icon: Clock, className: 'bg-wait-bg text-wait' },
  off: { icon: X, className: 'bg-control text-muted' },
}

/** What the guest's private link shows: where the signup stands, and how to pay when something is open. */
export default function SignupPage({ slug, restaurant, view, payee, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const t = SIGNUP_TEXTS[language]

  const { title, text } = view.state === 'invalid'
    ? { title: t.invalid_title, text: view.isPaid ? `${view.reason === 'event_cancelled' ? `${t.event_cancelled} ` : ''}${t.refund}` : t[view.reason] }
    : t[view.state]
  const mark = MARKS[view.state === 'invalid' || view.state === 'gone' ? 'off' : view.state === 'held' || view.state === 'waiting' ? 'wait' : 'ok']

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 text-center md:pt-6">
        <span className={cn('mb-1 flex size-[72px] items-center justify-center rounded-full', mark.className)}><mark.icon size={32} aria-hidden /></span>
        <h1 className="font-display text-[32px] leading-tight font-semibold text-balance md:text-[40px]">{title}</h1>
        <p className="text-balance text-muted">{text}</p>

        {view.state !== 'gone' && <Facts view={view} language={language} />}

        {'payment' in view && (
          <div className="mt-2 w-full">
            {payee
              ? <BankTransferBlock payee={payee} {...view.payment} payerName={view.payerName} language={language} />
              : <p className="rounded-card border border-line-strong p-4 text-muted">{EMAIL_TEXTS[language].bank_later}</p>}
          </div>
        )}

        {view.state !== 'gone' && view.state !== 'invalid' && <p className="mt-2 text-title text-balance text-quiet">{t.keep_link}</p>}
        <Link href={`/r/${slug}?lang=${language}`} className="mt-2 inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-title font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
          {t.to_restaurant}
        </Link>
      </div>
    </GuestShell>
  )
}

function Facts({ view, language }: { view: Exclude<SignupView, { state: 'gone' }>; language: Language }) {
  const { reference, places, amountCents, event } = view.facts
  const t = SIGNUP_TEXTS[language]
  const e = EMAIL_TEXTS[language]
  const isPaid = 'isPaid' in view && view.isPaid
  const rows: [string, string | number | null][] = [
    [t.number, reference],
    [e.date, event.date && formatDate(event.date, LOCALES[language], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
    [e.time, event.time],
    [e.event.places, places],
    [VOUCHER_TEXTS[language].bank_amount, amountCents > 0 ? `${formatMoney(amountCents / 100, language)}${isPaid ? ` · ${t.paid}` : ''}` : null],
  ]

  return (
    <section aria-label={e.event.event} className="mt-4 w-full rounded-card border border-line-strong bg-surface p-5 text-left">
      <h2 className="font-display text-[24px] leading-tight font-semibold break-words">{eventWords(event, language).name}</h2>
      <dl className="mt-3">
        {rows.filter(([, value]) => value !== null).map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-t border-line py-2.5">
            <dt className="text-muted">{label}</dt>
            <dd className="text-right font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
