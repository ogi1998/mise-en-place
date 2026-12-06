import type { ReactNode } from 'react'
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
  payerName?: string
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
export default function BankTransferBlock({ payee, amountCents, purpose, reference, payerName }: Props) {
  const amount = amountCents === null
    ? 'Po dogovoru / To be confirmed'
    : (amountCents / 100).toLocaleString('sl-SI', { style: 'currency', currency: 'EUR' })

  return (
    <div className="rounded-card border border-line-strong bg-raised p-4 text-left text-ink">
      {amountCents !== null && (
        <div className="mb-3 flex flex-col items-center border-b border-line pb-4 text-center">
          <UpnQrCode
            payment={{ payee, amountCents, purpose, reference, payer: { name: payerName } }}
            className="w-full max-w-60 rounded-field"
          />
          <p className="mt-2 text-ui text-muted">Skenirajte z mobilno banko · Scan with your banking app</p>
        </div>
      )}
      <dl>
        <Row label="Znesek / Amount"><strong className="font-semibold">{amount}</strong></Row>
        <Row label="Prejemnik / Payee">{payee.name}<br />{payee.street}, {payee.postalCity}</Row>
        <Row label="IBAN">{formatIban(payee.iban)}</Row>
        <Row label="Referenca / Reference">{formatReference(reference)}</Row>
        <Row label="Namen / Purpose">{purpose}</Row>
        {payee.bankName && <Row label="Banka / Bank">{payee.bankName}</Row>}
      </dl>
    </div>
  )
}
