'use client'

import { useState } from 'react'
import { BackLink } from '@/components/guest/events/EventsList'
import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { CallUs } from '@/components/guest/table/TablePage'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import { EVENT_TEXTS } from '@/lib/i18n/events'
import { formatMoney, type Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import { VOUCHER_TEXTS } from '@/lib/i18n/vouchers'
import type { Theme } from '@/lib/ui-preferences'
import { STAY_GUESTS, type VoucherOffer } from '@/lib/voucher-settings'
import { orderOf, startValue, type VoucherChoice } from './choice'
import OrderSummary from './OrderSummary'
import VoucherCard from './VoucherCard'
import VoucherSteps from './VoucherSteps'

type Props = {
  slug: string
  restaurantId: string
  restaurant: GuestRestaurant
  /** null = guests can't order now */
  offer: VoucherOffer | null
  isPractice: boolean
  languages: Language[]
  initialLanguage: Language
  initialTheme: Theme
}

/** Ordering a gift voucher: the steps, and beside them the voucher and what it costs. */
export default function VoucherPage({ slug, restaurantId, restaurant, offer: initialOffer, isPractice, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  const [offer, setOffer] = useState(initialOffer)
  const [choice, setChoice] = useState<VoucherChoice>({
    // With only one kind there is nothing to choose.
    kind: initialOffer?.offer_menu && !initialOffer.offer_value ? 'menu' : initialOffer?.offer_value && !initialOffer.offer_menu ? 'value' : null,
    courses: null, guests: STAY_GUESTS, value: initialOffer ? startValue(initialOffer) : 0, kindDone: false, glasses: null, wineGuests: STAY_GUESTS, nights: 0, stayDone: false, delivery: null,
  })
  const t = VOUCHER_PAGE_TEXTS[language]
  const order = orderOf(choice)
  const v = VOUCHER_TEXTS[language]
  const { forPeople } = EVENT_TEXTS[language]
  const isOpen = !!offer && (offer.offer_menu || offer.offer_value)

  const what = !order ? null : order.kind === 'value' ? formatMoney(order.value_cents / 100, language) : v.item_menu(order.courses, false)
  const details = order?.kind === 'menu' ? [forPeople(order.guests), order.glasses > 0 && `${order.glasses} ${t.glasses(order.glasses)}`, order.nights > 0 && `${order.nights} ${t.nights(order.nights)}`].filter(Boolean).join(' · ') : null

  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <BackLink href={`/r/${slug}?lang=${language}`} label={TABLE_TEXTS[language].back} />
      {isPractice && isOpen && <p role="status" className="mt-3 rounded-card bg-wait-bg px-5 py-3 font-semibold text-wait">{t.sample}</p>}
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[380px_minmax(0,600px)] lg:justify-between lg:gap-16">
        <div className="flex flex-col gap-5 lg:sticky lg:top-6">
          <h1 className="font-display text-[34px] leading-[1.05] font-semibold md:text-[44px]">{t.title}</h1>
          {isOpen && (
            <div className="flex flex-col gap-5 max-lg:hidden">
              <VoucherCard restaurantName={restaurant.name} title={t.title} what={what} details={details} />
              {order && <OrderSummary offer={offer} order={order} language={language} />}
            </div>
          )}
        </div>
        {isOpen
          ? <VoucherSteps restaurantId={restaurantId} restaurantName={restaurant.name} offer={offer} language={language} choice={choice} onChoice={setChoice} onOffer={setOffer} onClosed={() => setOffer(null)} />
          : (
            <div role="status" className="rounded-card bg-wait-bg px-5 py-4 text-[17px] font-medium text-wait">
              <p>{t.closed}</p>
              <CallUs phone={restaurant.phone} label={TABLE_TEXTS[language].call} />
            </div>
          )}
      </div>
    </GuestShell>
  )
}
