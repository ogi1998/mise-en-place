'use client'

import { Ticket } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Tile, TileRow } from '@/components/manager/ui/Tile'
import VoucherStatusChip from '@/components/manager/vouchers/VoucherStatusChip'
import { formatMoney } from '@/lib/i18n/languages'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import { voucherSummary } from '@/services/manager/vouchers/list'
import type { VouchersToday } from '@/services/manager/vouchers/queries'

const LINK = { href: '/vouchers', label: 'All vouchers' }

/** vouchers is null when they could not be loaded. */
export default function VouchersTile({ vouchers, nextNumber, openedAt }: { vouchers: VouchersToday | null; nextNumber: string | null; openedAt: number }) {
  const display = useDisplay()
  if (!vouchers) return <Tile title="Vouchers" icon={Ticket} link={LINK}><p role="alert" className="text-ui text-risk">Vouchers could not be loaded.</p></Tile>

  const { sold, newest } = vouchers
  return (
    <Tile title="Vouchers" icon={Ticket} link={LINK}>
      <div className="flex flex-col gap-2.5">
        <p className="text-[34px] leading-none font-semibold tracking-tight text-ink tabular-nums">
          {formatMoney(sold.cents / 100, 'en')} <span className="text-base font-medium tracking-normal text-quiet">sold today</span>
        </p>
        <p className="text-label text-quiet tabular-nums">{[`${plural(sold.count, 'voucher')} paid today`, nextNumber && `next number ${nextNumber}`].filter(Boolean).join(' · ')}</p>
      </div>
      {newest.length > 0 && (
        <div>
          {newest.map((voucher) => (
            <TileRow
              key={voucher.id}
              href={openPath('/vouchers', voucher.id, openedAt)}
              when={display.date(voucher.created_at, { year: false })}
              name={voucher.is_gift ? 'Gift from the house' : voucher.buyer_name || 'Erased guest'}
              detail={[voucher.code, voucherSummary(voucher).name, voucher.price_cents && formatMoney(voucher.price_cents / 100, 'en')].filter(Boolean).join(' · ')}
              chip={<VoucherStatusChip status={voucher.status} />}
            />
          ))}
        </div>
      )}
    </Tile>
  )
}
