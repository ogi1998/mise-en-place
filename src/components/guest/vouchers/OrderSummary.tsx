import { formatMoney, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import { voucherPrice, type VoucherOffer, type VoucherOrder } from '@/lib/voucher-settings'

/** Every part with its price, and the total. */
export default function OrderSummary({ offer, order, language }: { offer: VoucherOffer; order: VoucherOrder; language: Language }) {
  const t = VOUCHER_PAGE_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const { parts, total } = voucherPrice(offer, order)
  const money = (cents: number) => formatMoney(cents / 100, language)
  const names = {
    value: t.value_kind,
    menu: order.kind === 'menu' ? `${v.item_menu(order.courses, false)} × ${order.guests}` : '',
    wine: order.kind === 'menu' ? `${order.glasses} ${t.glasses(order.glasses)} × ${order.wine_guests}` : '',
    stay: order.kind === 'menu' ? v.with_nights(order.nights) : '',
    post: v.deliveries.physical,
  }

  return (
    <section aria-label={t.summary} className="rounded-card border border-line-strong bg-surface px-5 py-2">
      <dl>
        {(Object.keys(names) as (keyof typeof names)[]).filter((key) => parts[key]).map((key) => (
          <div key={key} className="flex justify-between gap-4 border-t border-line py-3 first:border-t-0">
            <dt className="text-muted">{names[key]}</dt>
            <dd className="text-right font-semibold whitespace-nowrap tabular-nums">{money(parts[key]!)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-line-strong py-3">
          <dt className="font-semibold">{TABLE_TEXTS[language].package_total}</dt>
          <dd aria-live="polite" className="font-display text-[28px] leading-none font-semibold tabular-nums">{money(total)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-line py-3 text-title">
          <dt className="text-muted">{t.validity}</dt>
          <dd className="text-right">{t.validity_text}</dd>
        </div>
      </dl>
    </section>
  )
}
