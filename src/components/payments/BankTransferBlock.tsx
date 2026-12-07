import type { ReactNode } from 'react'
import { formatDate } from '@/lib/dates'
import { formatMoney, LOCALES, type Language } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Payee } from '@/lib/payments/bank-transfer'
import { formatIban } from '@/lib/payments/iban'
import { formatReference } from '@/lib/payments/upn-qr'
import UpnQrCode from './UpnQrCode'

type Props = {
  payee: Payee
  /** null = no fixed price yet: the details are shown without a QR. */
  amountCents: number | null
  purpose: string
  reference: string
  /** 'YYYY-MM-DD'; null = no last day. */
  dueDate: string | null
  payerName?: string
  language: Language
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-b border-line py-2 last:border-0">
      <dt className="text-label text-quiet">{label}</dt>
      <dd className="text-title break-words text-ink tabular-nums">{children}</dd>
    </div>
  )
}

/** How to pay by bank transfer: details to copy and the UPN QR to scan. */
export default function BankTransferBlock({ payee, amountCents, purpose, reference, dueDate, payerName, language }: Props) {
  const t = VOUCHER_TEXTS[language]
  const amount = amountCents === null
    ? t.bank_no_amount
    : formatMoney(amountCents / 100, language)

  return (
    <div className="rounded-card border border-line-strong bg-raised p-4 text-left text-ink">
      {amountCents !== null && (
        <div className="mb-3 flex flex-col items-center border-b border-line pb-4 text-center">
          <UpnQrCode
            payment={{ payee, amountCents, purpose, reference, dueDate: dueDate ?? undefined, payer: { name: payerName } }}
          />
          <p className="mt-2 text-ui text-muted">{t.bank_scan}</p>
        </div>
      )}
      <dl>
        <Row label={t.bank_amount}><strong className="font-semibold">{amount}</strong></Row>
        <Row label={t.bank_payee}>{payee.name}<br />{payee.street}, {payee.postalCity}</Row>
        <Row label="IBAN">{formatIban(payee.iban)}</Row>
        <Row label={t.bank_reference}>{formatReference(reference)}</Row>
        <Row label={t.bank_purpose}>{purpose}</Row>
        {dueDate && <Row label={t.bank_due}>{formatDate(dueDate, LOCALES[language], { day: 'numeric', month: 'long', year: 'numeric' })}</Row>}
        {payee.bankName && <Row label={t.bank_name}>{payee.bankName}</Row>}
      </dl>
    </div>
  )
}
