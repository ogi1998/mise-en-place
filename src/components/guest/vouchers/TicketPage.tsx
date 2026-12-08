'use client'

import Link from 'next/link'
import { Check, Clock, FileDown, X, type LucideIcon } from 'lucide-react'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import BankTransferBlock from '@/components/payments/BankTransferBlock'
import { cn } from '@/components/ui/cn'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { formatDate } from '@/lib/dates'
import { EMAIL_TEXTS } from '@/lib/i18n/emails'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS, voucherItem } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import type { Theme } from '@/lib/ui-preferences'
import { voucherPath, type TicketState } from '@/services/guest/vouchers/ticket'
import { DOCUMENTS, type DocumentList, type DocumentState } from '@/services/vouchers/documents'
import type { voucherPayment } from '@/services/manager/vouchers/payment'
import type { Voucher } from '@/services/manager/vouchers/types'

type Props = {
  slug: string
  restaurant: GuestRestaurant
  token: string
  state: TicketState
  documents: DocumentList
  voucher: Pick<
    Voucher,
    | 'type' | 'amount' | 'courses' | 'wines' | 'wine_guests' | 'guests' | 'nights' | 'hotel_addon' | 'delivery_type' | 'price_cents'
    | 'order_number' | 'voucher_number' | 'expires_at' | 'is_practice'
  >
  /** Only while it waits for the payment. `payee` null: the restaurant removed its bank details. */
  payment: { payee: Payee | null; payerName: string; details: ReturnType<typeof voucherPayment> } | null
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

const MARKS: Record<TicketState, { icon: LucideIcon; className: string }> = {
  awaiting_payment: { icon: Clock, className: 'bg-wait-bg text-wait' },
  paid: { icon: Check, className: 'bg-ok-bg text-ok' },
  redeemed: { icon: Check, className: 'bg-control text-muted' },
  void: { icon: X, className: 'bg-control text-muted' },
}

const RANK: Record<DocumentState, number> = { ready: 0, open: 0, paid: 0, later: 1, closed: 2 }

const PILL = 'inline-flex min-h-11 items-center rounded-full border border-line-strong px-5 text-title font-semibold hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

/** The guest's private link: the thank-you right after ordering, and later where the voucher stands. */
export default function TicketPage({ slug, restaurant, token, state, documents, voucher, payment, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const t = VOUCHER_PAGE_TEXTS[language]
  const Mark = MARKS[state]
  const isPaid = state === 'paid' || state === 'redeemed'

  const rows: [string, string | null][] = [
    [t.voucher_number, voucher.voucher_number],
    [t.order_number, voucher.order_number],
    [t.steps.kind.title, voucherItem(voucher, language)],
    [t.steps.delivery.title, VOUCHER_TEXTS[language].deliveries[voucher.delivery_type]],
    [voucher.type === 'value' ? t.total : TABLE_TEXTS[language].package_total, voucher.price_cents && `${formatMoney(voucher.price_cents / 100, language)}${isPaid ? ` · ${t.paid}` : ''}`],
    isPaid
      ? [t.valid_until, voucher.expires_at && formatDate(voucher.expires_at, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })]
      : [t.validity, state === 'awaiting_payment' ? t.validity_text : null],
  ].map(([label, value]) => [label as string, value || null])

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <div className="mx-auto flex w-full max-w-[560px] flex-col items-center gap-3 text-center md:pt-6">
        {voucher.is_practice && <p role="status" className="mb-3 w-full rounded-card bg-wait-bg px-4 py-3 font-semibold text-wait">{t.sample}</p>}
        <span className={cn('mb-1 flex size-[72px] items-center justify-center rounded-full', Mark.className)}><Mark.icon size={32} aria-hidden /></span>
        <div role="status" className="flex flex-col gap-3">
          <h1 className="font-display text-[32px] leading-tight font-semibold text-balance md:text-[40px]">{t.ticket[state].title}</h1>
          <p className="text-balance text-muted">{t.ticket[state].text}</p>
        </div>

        <dl className="mt-4 w-full rounded-card border border-line-strong bg-surface px-5 py-2 text-left">
          {rows.filter(([, value]) => value).map(([label, value]) => (
            <div key={label} className="flex justify-between gap-6 border-t border-line py-2.5 first:border-t-0">
              <dt className="shrink-0 text-muted">{label}</dt>
              <dd className="text-right font-semibold text-balance tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        {Object.keys(documents).length > 0 && (
          <section aria-label={t.documents} className="mt-2 w-full rounded-card border border-line-strong bg-surface px-5 py-2 text-left">
            {/* What counts now comes first. */}
            {DOCUMENTS.filter((kind) => documents[kind]).sort((a, b) => RANK[documents[a]!] - RANK[documents[b]!]).map((kind) => {
              const now = documents[kind]!
              const text = <span className="min-w-0"><span className="block font-semibold">{t.document_names[kind]}</span><span className="text-title text-muted">{t.document_states[now]}</span></span>
              const look = 'flex min-h-14 items-center justify-between gap-4 border-t border-line py-2.5 first:border-t-0'
              return now === 'later'
                ? <p key={kind} className={cn(look, 'opacity-45')}>{text}</p>
                : <a key={kind} href={`${voucherPath(token)}/${kind}.pdf`} target="_blank" rel="noreferrer" className={cn(look, 'group focus-visible:outline-2 focus-visible:outline-accent')}>{text}<span className="flex shrink-0 items-center gap-2 text-title font-semibold underline-offset-4 group-hover:underline"><FileDown size={18} aria-hidden /> PDF</span></a>
            })}
          </section>
        )}

        {payment && (
          <div className="mt-2 w-full">
            {payment.payee
              ? <BankTransferBlock payee={payment.payee} {...payment.details} payerName={payment.payerName} language={language} />
              : <p className="rounded-card border border-line-strong p-4 text-muted">{EMAIL_TEXTS[language].bank_later}</p>}
          </div>
        )}
        {state !== 'void' && !!voucher.nights && <p className="mt-1 text-title text-balance text-muted">{VOUCHER_TEXTS[language].tourist_tax}</p>}
        {state !== 'void' && <p className="mt-1 text-title text-balance text-quiet">{t.keep_link}</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Link href={`/r/${slug}/vouchers?lang=${language}`} className={PILL}>{t.again}</Link>
          <Link href={`/r/${slug}?lang=${language}`} className={PILL}>{TABLE_TEXTS[language].to_restaurant}</Link>
        </div>
      </div>
    </GuestShell>
  )
}
