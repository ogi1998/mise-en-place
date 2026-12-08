'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { FileText } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { sendChange } from '@/components/manager/send'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import SidePanel from '@/components/ui/SidePanel'
import { formatMoney, LANGUAGE_NAMES } from '@/lib/i18n/languages'
import { formatReference } from '@/lib/payments/upn-qr'
import { canDeleteVoucher, canEditVoucher, isPastValidity, voucherActions, voucherMessages } from '@/lib/vouchers'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import { voucherLines, voucherSummary } from '@/services/manager/vouchers/list'
import type { Voucher, VoucherDetails, VoucherMessage } from '@/services/manager/vouchers/types'
import { DOCUMENTS, voucherDocuments, type DocumentKind, type DocumentState } from '@/services/vouchers/documents'
import VoucherEdit from './VoucherEdit'
import VoucherQuestion, { type VoucherTask } from './VoucherQuestion'
import VoucherStatusChip from './VoucherStatusChip'
import { DELIVERIES } from './VoucherRow'

type Props = {
  /** null = closed */
  voucher: Voucher | null
  today: string
  onClose: () => void
  /** After a change: load the list again. */
  onChanged: () => void
}

/** Everything about one voucher, beside the list. */
export default function VoucherPanel({ voucher, today, onClose, onChanged }: Props) {
  return (
    <SidePanel open={!!voucher} onClose={onClose} title={voucher?.code ?? ''}>
      {voucher && <Details key={voucher.id} voucher={voucher} today={today} onClose={onClose} onChanged={onChanged} />}
    </SidePanel>
  )
}

const ACTIONS = { mark_paid: 'Mark as paid', redeem: 'Redeem at checkout', void: 'Cancel' }
const PAPERS: Record<DocumentKind, string> = { bon: 'Voucher', predracun: 'Pro-forma', racun: 'Receipt' }
const PAPER_NOTES: Partial<Record<DocumentState, string>> = { later: 'preview, not paid', closed: 'closed' }

function Details({ voucher, today, onClose, onChanged }: Omit<Props, 'voucher'> & { voucher: Voucher }) {
  const display = useDisplay()
  const [task, setTask] = useState<VoucherTask | null>(null)
  const [done, setDone] = useState('')
  const [isEditing, setIsEditing] = useState(false)
  const { status } = voucher
  const { name, detail } = voucherSummary(voucher)
  const documents = voucherDocuments(voucher)
  // Staff see the voucher before the payment too, as a preview; there is no receipt yet.
  const papers = DOCUMENTS.filter((kind) => documents[kind] && (kind === 'bon' || documents[kind] !== 'later'))
  const actions = voucherActions(status)
  const address = voucher.delivery_address
  const date = (value: string | null) => value && display.date(value)

  if (isEditing) return <VoucherEdit voucher={voucher} onClose={() => setIsEditing(false)} onSaved={() => { setIsEditing(false); setDone('Saved.'); onChanged() }} />

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <VoucherStatusChip status={status} />
          {voucher.is_practice && <Chip tone="info">Sample</Chip>}
        </div>
        <p className="text-heading font-semibold text-ink">{name}</p>
        {detail && <p className="text-ui text-muted">{detail}</p>}
        {status === 'awaiting_payment' && (
          <p className="rounded-control bg-wait-bg px-3 py-2 text-ui text-wait">
            Waiting for the bank transfer.{voucher.pay_until && ` The order cancels itself after ${display.date(voucher.pay_until)}.`}
          </p>
        )}
        {isPastValidity(voucher) && <p className="rounded-control bg-risk-bg px-3 py-2 text-ui text-risk">It was valid until {date(voucher.expires_at)}. You can still accept it.</p>}
      </div>

      {(actions.length > 0 || canEditVoucher(status)) && (
        <div className="grid grid-cols-2 gap-2">
          {actions.filter((action) => action !== 'void').map((action) => (
            <Button key={action} variant="primary" size="lg" className="col-span-2" onClick={() => { setDone(''); setTask(action) }}>{ACTIONS[action]}</Button>
          ))}
          {canEditVoucher(status) && <Button size="lg" onClick={() => { setDone(''); setIsEditing(true) }}>Edit</Button>}
          {actions.includes('void') && <Button size="lg" onClick={() => { setDone(''); setTask('void') }}>{status === 'awaiting_payment' ? 'Cancel order' : 'Cancel voucher'}</Button>}
        </div>
      )}
      <p role="status" className={done ? 'text-ui text-ok' : 'hidden'}>{done}</p>

      <Section title="What was bought">
        {voucherLines(voucher).map(({ text, cents }) => <Fact key={text} label={text}>{formatMoney(cents / 100, 'en')}</Fact>)}
        {!!voucher.price_cents && <Fact label="Total" isStrong>{formatMoney(voucher.price_cents / 100, 'en')}</Fact>}
        {!voucher.price_cents && <Fact label="Price">{voucher.is_gift ? 'Gift, no charge' : 'Not set'}</Fact>}
      </Section>

      {papers.length > 0 && (
        <Section title="Papers">
          <div className="grid grid-cols-2 gap-2 pt-1">
            {papers.map((kind) => {
              const note = PAPER_NOTES[documents[kind]!]
              return (
                <a
                  key={kind}
                  href={`/api/manager/vouchers/${voucher.id}/documents/${kind}.pdf`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-11 items-center gap-2 rounded-control border border-line-strong px-3 py-1.5 text-ui font-medium text-ink hover:bg-hover focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <FileText size={16} aria-hidden className="shrink-0 text-muted" />
                  <span>{PAPERS[kind]}{note && <span className="block text-label font-normal text-quiet">{note}</span>}</span>
                </a>
              )
            })}
          </div>
        </Section>
      )}

      <Section title={voucher.is_gift ? 'Gift from the house' : 'Buyer'}>
        {!voucher.is_gift && <Fact label="Name">{voucher.buyer_name}</Fact>}
        {!voucher.is_gift && <Fact label="Email">{voucher.buyer_email}</Fact>}
        <Fact label="Phone">{voucher.buyer_phone}</Fact>
        <Fact label="Gift for">{voucher.recipient_name}</Fact>
        <Fact label="Delivery">{DELIVERIES[voucher.delivery_type]}</Fact>
        <Fact label="Address">{address && [address.street, [address.postal_code, address.city].filter(Boolean).join(' '), address.country].filter(Boolean).join(', ')}</Fact>
        <Fact label="Language">{LANGUAGE_NAMES[voucher.language]}</Fact>
        <Fact label="Text on the voucher">{voucher.dedication}</Fact>
        <Fact label="Note">{voucher.buyer_note}</Fact>
      </Section>

      <Section title="Payment and use">
        <Fact label="Order number">{voucher.order_number}</Fact>
        <Fact label="Voucher number">{voucher.voucher_number}</Fact>
        <Fact label={voucher.is_gift ? 'Issued' : 'Ordered'}>{date(voucher.created_at)}</Fact>
        {status === 'awaiting_payment' && <Fact label="Reference">{formatReference(voucherPayment(voucher).reference)}</Fact>}
        <Fact label="Paid">{date(voucher.paid_on)}</Fact>
        <Fact label="Payment note">{voucher.paid_note}</Fact>
        <Fact label="Valid until">{date(voucher.expires_at)}</Fact>
        <Fact label="Redeemed">{date(voucher.redeemed_at)}</Fact>
        <Fact label="Cancelled">{date(voucher.voided_at)}</Fact>
        <Fact label="Reason">{voucher.void_reason}</Fact>
      </Section>

      {/* Paying sends emails a moment later, so they are loaded again. */}
      <Messages key={status} voucher={voucher} />

      {canDeleteVoucher(voucher) && (
        <div className="border-t border-line pt-4">
          <Button variant="danger" size="lg" onClick={() => setTask('delete')}>Delete for good</Button>
        </div>
      )}

      <VoucherQuestion
        key={task}
        voucher={voucher}
        task={task}
        today={today}
        onClose={() => setTask(null)}
        onDone={(message) => {
          setTask(null)
          setDone(message)
          onChanged()
          if (task === 'delete') onClose()
        }}
      />
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="border-t border-line pt-4">
      <h3 className="mb-1.5 text-ui font-semibold text-ink">{title}</h3>
      {children}
    </section>
  )
}

/** Left out when there is nothing to say. */
function Fact({ label, isStrong = false, children }: { label: string; isStrong?: boolean; children: ReactNode }) {
  if (!children) return null
  return (
    <div className="flex justify-between gap-4 py-1 text-ui">
      <span className={isStrong ? 'font-semibold text-ink' : 'shrink-0 text-muted'}>{label}</span>
      <span className={`min-w-0 text-right break-words tabular-nums ${isStrong ? 'font-semibold text-ink' : 'text-ink'}`}>{children}</span>
    </div>
  )
}

const MESSAGE_NAMES: Record<string, string> = {
  voucher_ordered: 'Order with payment details', voucher_ready: 'Voucher is ready', voucher_unpaid: 'Order cancelled, not paid',
  owner_voucher_ordered: 'New order', owner_voucher_paid: 'Voucher paid', owner_voucher_unpaid: 'Order cancelled, not paid',
}
const MESSAGE_STATES: Record<VoucherMessage['status'], string> = { sent: 'Sent', sending: 'Being sent', failed: 'Not sent', held: 'Held back: too many emails today' }
const TO = { guest: 'buyer', owner: 'restaurant' }

type Audience = VoucherMessage['audience']

/** Which emails went out, sending them again, and the buyer's private link. */
function Messages({ voucher }: { voucher: Voucher }) {
  const display = useDisplay()
  const url = `/api/manager/vouchers/${voucher.id}`
  const [details, setDetails] = useState<VoucherDetails | null>(null)
  const [version, setVersion] = useState(0)
  const [asked, setAsked] = useState<Audience | null>(null)
  const [isSending, setIsSending] = useState(false)
  const [note, setNote] = useState<{ text: string; isError: boolean } | null>(null)

  useEffect(() => {
    let isCurrent = true
    async function load() {
      const answer = await fetch(url).then((response) => (response.ok && !response.redirected ? (response.json() as Promise<VoucherDetails>) : null)).catch(() => null)
      if (!isCurrent) return
      if (answer) setDetails(answer)
      else setNote({ text: 'The emails could not be loaded.', isError: true })
    }
    load()
    // Emails go out in the background right after a change.
    const timer = setTimeout(load, 4000)
    return () => { isCurrent = false; clearTimeout(timer) }
  }, [url, version])

  const possible = voucherMessages(voucher.status)
  const isPossible = possible && !voucher.is_gift && !!voucher.buyer_email
  const wasSent = (audience: Audience) => !!possible && !!details?.messages.some(({ type, status }) => type === possible[audience] && status === 'sent')

  async function send(audience: Audience, again: boolean) {
    setIsSending(true)
    setNote(null)
    const result = await sendChange<{ result: 'sent' | 'failed' | 'held' }>(`${url}/messages`, 'POST', { to: audience, again })
    setIsSending(false)
    setAsked(null)
    if (result.error !== undefined) {
      // Someone else sent it in the meantime.
      if (result.code === 'already_sent') return setAsked(audience)
      return setNote({ text: result.error, isError: true })
    }
    setNote(result.result === 'sent' ? { text: `Sent to the ${TO[audience]}.`, isError: false } : { text: result.result === 'held' ? 'Not sent: this address already got too many emails today. Try again tomorrow.' : 'Not sent. Please try again.', isError: true })
    setVersion(version + 1)
  }

  async function copyLink() {
    const link = `${window.location.origin}${details!.guest_path}`
    const copied = await navigator.clipboard.writeText(link).then(() => true, () => false)
    setNote({ text: copied ? 'Copied. Whoever has this link sees the order and its papers, so send it only to the buyer.' : `Copy it yourself: ${link}`, isError: false })
  }

  return (
    <Section title="Emails">
      {details?.messages.length === 0 && <p className="text-ui text-muted">None sent.</p>}
      <ul>
        {details?.messages.map(({ id, audience, type, status, created_at }) => (
          <li key={id} className="flex justify-between gap-4 py-1 text-ui">
            <span className="text-ink">{MESSAGE_NAMES[type] ?? type}<span className="block text-label text-quiet">To the {TO[audience]}</span></span>
            <span className={`text-right tabular-nums ${status === 'failed' || status === 'held' ? 'text-risk' : 'text-muted'}`}>{MESSAGE_STATES[status]}<span className="block text-label">{display.date(created_at, { year: false })}, {display.time(created_at)}</span></span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap gap-2">
        {details && isPossible && (['guest', 'owner'] as const).map((audience) => (
          <Button key={audience} disabled={isSending} onClick={() => (wasSent(audience) ? setAsked(audience) : send(audience, false))}>
            {wasSent(audience) ? 'Send again' : 'Send'} to the {TO[audience]}
          </Button>
        ))}
        {details?.guest_path && <Button onClick={copyLink}>Copy the buyer’s link</Button>}
      </div>
      {note && <p role={note.isError ? 'alert' : 'status'} className={`mt-2 text-ui break-words ${note.isError ? 'text-risk' : 'text-ok'}`}>{note.text}</p>}

      <ConfirmDialog open={!!asked} onClose={() => setAsked(null)} onConfirm={() => send(asked!, true)} title="Send it again?" confirmLabel="Send again" busy={isSending}>
        <p>“{possible && asked && MESSAGE_NAMES[possible[asked]]}” already went out to the {asked && TO[asked]}.</p>
      </ConfirmDialog>
    </Section>
  )
}
