import type { ReactNode } from 'react'
import { ReceiptEuro, Ticket } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import { formatMoney } from '@/lib/i18n/languages'
import { isPastValidity } from '@/lib/vouchers'
import { voucherNumberText, voucherSummary } from '@/services/manager/vouchers/list'
import type { DeliveryType, Voucher } from '@/services/manager/vouchers/types'
import { voucherDocuments, type DocumentKind } from '@/services/vouchers/documents'
import VoucherMenu, { type VoucherTask } from './VoucherMenu'
import VoucherStatusChip from './VoucherStatusChip'

const DELIVERIES: Record<DeliveryType, string> = { digital: 'Email', print: 'Print at home', physical: 'Post', pickup: 'Pickup' }

// Outside the component: as a ref it then runs once, when the row appears, not on every render.
const scrollToRow = (row: HTMLElement | null) => row?.scrollIntoView({ block: 'center' })

type Props = { voucher: Voucher; isOpen: boolean; onPick: (task: VoucherTask) => void }

export default function VoucherRow({ voucher, isOpen, onPick }: Props) {
  const display = useDisplay()
  const number = voucherNumberText(voucher)
  const { name, detail } = voucherSummary(voucher)
  const documents = voucherDocuments(voucher)
  // The receipt; while unpaid, or when the pro-forma is the receipt, that one.
  const receipt: DocumentKind | null = documents.racun === 'paid' ? 'racun' : documents.predracun ? 'predracun' : null
  const isPast = isPastValidity(voucher)

  return (
    <tr ref={isOpen ? scrollToRow : undefined} className={cn('border-b border-line', isOpen && 'bg-selected')}>
      <td className="px-2 py-3 whitespace-nowrap tabular-nums">
        <p className={number.isNumber ? 'font-semibold text-ink' : 'text-quiet'}>{number.text}</p>
        <p className="text-label text-quiet lg:hidden">{voucher.order_number ?? '—'}</p>
        {!!voucher.price_cents && <p className="text-label text-muted sm:hidden">{formatMoney(voucher.price_cents / 100, 'en')}</p>}
        {voucher.is_practice && <Chip tone="info">Sample</Chip>}
      </td>
      <td className="hidden px-2 whitespace-nowrap text-muted tabular-nums lg:table-cell">{voucher.order_number ?? '—'}</td>
      <td className="hidden px-2 whitespace-nowrap text-muted tabular-nums xl:table-cell">{display.date(voucher.created_at)}</td>
      <td className="w-full max-w-0 min-w-[120px] px-2 py-3">
        <p className="truncate text-ink">{voucher.is_gift ? 'Gift from the house' : voucher.buyer_name || 'Erased guest'}</p>
        <p className="truncate text-label text-quiet">{voucher.recipient_name ? `Gift for ${voucher.recipient_name}` : voucher.buyer_email}</p>
        {/* On phones there are no columns for these. */}
        <div className="mt-1 sm:hidden"><VoucherStatusChip status={voucher.status} /></div>
      </td>
      <td className="hidden px-2 md:table-cell lg:whitespace-nowrap">
        <p className="text-ink">{name}</p>
        {detail && <p className="text-label text-quiet">{detail}</p>}
      </td>
      <td className="hidden px-2 text-right whitespace-nowrap text-ink tabular-nums sm:table-cell">{voucher.price_cents ? formatMoney(voucher.price_cents / 100, 'en') : '—'}</td>
      <td className="hidden px-2 whitespace-nowrap text-muted xl:table-cell">{DELIVERIES[voucher.delivery_type]}</td>
      <td className="hidden px-2 py-3 whitespace-nowrap sm:table-cell">
        <VoucherStatusChip status={voucher.status} />
        {voucher.expires_at && (voucher.status === 'paid' || voucher.status === 'gift') && (
          <p className={cn('mt-1 text-label tabular-nums', isPast ? 'text-risk' : 'text-quiet')}>{isPast ? 'Ended' : 'Until'} {display.date(voucher.expires_at)}</p>
        )}
      </td>
      <td className="py-1 pl-2">
        <div className="flex items-center justify-end">
          <Paper voucher={voucher} kind={documents.bon ? 'bon' : null} label={documents.bon === 'later' ? 'Preview voucher (not paid)' : 'Open voucher'}><Ticket size={18} aria-hidden /></Paper>
          <Paper voucher={voucher} kind={receipt} label={receipt === 'racun' ? 'Open receipt' : 'Open pro-forma'}><ReceiptEuro size={18} aria-hidden /></Paper>
          <VoucherMenu voucher={voucher} onPick={onPick} />
        </div>
      </td>
    </tr>
  )
}

/** Opens a PDF in a new tab; an empty place when there is none, so the icons of all rows stay in line. */
function Paper({ voucher, kind, label, children }: { voucher: Voucher; kind: DocumentKind | null; label: string; children: ReactNode }) {
  if (!kind) return <span className="size-9 shrink-0" />
  return (
    <a
      href={`/api/manager/vouchers/${voucher.id}/documents/${kind}.pdf`}
      target="_blank"
      rel="noreferrer"
      title={label}
      aria-label={`${label}, ${voucher.code}`}
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-control text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
    >
      {children}
    </a>
  )
}
