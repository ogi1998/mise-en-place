import Link from 'next/link'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Chip } from '@/components/ui/Chip'
import { formatMoney } from '@/lib/i18n/languages'
import { voucherPrice, type VoucherOffer } from '@/lib/voucher-settings'
import { draftOrder, draftSummary, missingParts, type SavedDraft } from '@/services/manager/vouchers/draft'
import { voucherSummary } from '@/services/manager/vouchers/list'
import { DELIVERIES } from './VoucherRow'

/** A voucher that isn't issued yet, above the others. It opens on its own page. */
export default function DraftRow({ saved: { id, draft, updated_at }, offer, today }: { saved: SavedDraft; offer: VoucherOffer; today: string }) {
  const display = useDisplay()
  const { name, detail } = voucherSummary(draftSummary(draft))
  const isReady = missingParts(draft, offer, today).length === 0
  const total = draft.is_gift ? '—' : formatMoney(voucherPrice(offer, draftOrder(draft)).total / 100, 'en')
  const chip = <Chip tone={isReady ? 'ok' : 'neutral'}>{isReady ? 'Ready to issue' : 'Draft'}</Chip>

  return (
    <tr className="relative border-b border-line hover:bg-hover">
      <td className="px-2 py-3 whitespace-nowrap text-quiet">Draft<p className="text-label text-muted tabular-nums sm:hidden">{total}</p></td>
      <td className="hidden px-2 text-quiet lg:table-cell">—</td>
      <td className="hidden px-2 whitespace-nowrap text-muted tabular-nums xl:table-cell">{display.date(updated_at)}</td>
      <td className="w-full max-w-0 min-w-[120px] px-2 py-3">
        {/* The link covers the whole row. */}
        <Link href={`/vouchers/drafts/${id}`} className="block truncate text-ink after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent">
          {draft.is_gift ? 'Gift from the house' : draft.name.trim() || 'No buyer yet'}
        </Link>
        <p className="truncate text-label text-quiet">{draft.gift_for.trim() ? `Gift for ${draft.gift_for}` : draft.is_gift ? '' : draft.email}</p>
        <div className="mt-1 sm:hidden">{chip}</div>
      </td>
      <td className="hidden px-2 md:table-cell lg:whitespace-nowrap"><p className="text-ink">{name}</p>{detail && <p className="text-label text-quiet">{detail}</p>}</td>
      <td className="hidden px-2 text-right whitespace-nowrap text-ink tabular-nums sm:table-cell">{total}</td>
      <td className="hidden px-2 whitespace-nowrap text-muted xl:table-cell">{DELIVERIES[draft.delivery]}</td>
      <td className="hidden px-2 py-3 whitespace-nowrap sm:table-cell">{chip}</td>
      <td />
    </tr>
  )
}
