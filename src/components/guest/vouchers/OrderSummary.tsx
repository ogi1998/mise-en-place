import { formatMoney, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import { menuPackages, menuPrice, voucherPrice, type VoucherOffer, type VoucherOrder } from '@/lib/voucher-settings'

/** Every part with its price, and the total. */
export default function OrderSummary({ offer, order, language }: { offer: VoucherOffer; order: VoucherOrder; language: Language }) {
  const t = VOUCHER_PAGE_TEXTS[language]
  const v = VOUCHER_TEXTS[language]
  const { parts, total } = voucherPrice(offer, order)
  const money = (cents: number) => formatMoney(cents / 100, language)
  // The same lines as on the receipt: a menu with wine is one package with one price.
  const packages = order.kind === 'menu' ? menuPackages(order, menuPrice(offer, order.courses), order.glasses * offer.wine_glass_cents) : []
  const lines: [string, number | undefined][] = [
    [t.value_kind, parts.value],
    ...packages.map(({ glasses, count, unit }): [string, number] => [`${order.kind === 'menu' && (glasses ? v.menu_with_wine(order.courses, glasses) : v.item_menu(order.courses, false))} × ${count}`, count * unit]),
    [order.kind === 'menu' ? v.with_nights(order.nights) : '', parts.stay],
    [v.deliveries.physical, parts.post],
  ]

  return (
    <section aria-label={t.summary} className="rounded-card border border-line-strong bg-surface px-5 py-2">
      <dl>
        {lines.filter(([, cents]) => cents).map(([name, cents]) => (
          <div key={name} className="flex justify-between gap-4 border-t border-line py-3 first:border-t-0">
            <dt className="text-muted">{name}</dt>
            <dd className="text-right font-semibold whitespace-nowrap tabular-nums">{money(cents!)}</dd>
          </div>
        ))}
        <div className="flex items-baseline justify-between gap-4 border-t border-line-strong py-3">
          <dt className="font-semibold">{order.kind === 'value' ? t.total : TABLE_TEXTS[language].package_total}</dt>
          <dd aria-live="polite" className="font-display text-[28px] leading-none font-semibold tabular-nums">{money(total)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-line py-3 text-title">
          <dt className="text-muted">{t.validity}</dt>
          <dd className="text-right">{t.validity_text}</dd>
        </div>
      </dl>
      {!!parts.stay && <p className="border-t border-line py-3 text-title text-muted">{v.tourist_tax}</p>}
    </section>
  )
}
