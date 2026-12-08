import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import VoucherPage from '@/components/guest/vouchers/VoucherPage'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { isModuleEnabled } from '@/lib/modules'
import { getPayee } from '@/lib/payments/bank-transfer'
import { voucherOffer } from '@/lib/voucher-settings'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'
import { getVoucherSettings } from '@/services/vouchers/settings'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await getGuestRestaurant((await params).slug)
  return restaurant ? { title: restaurant.name } : {}
}

export default async function GuestVoucherPage({ params, searchParams }: Props) {
  const restaurant = await getGuestRestaurant((await params).slug)
  if (!restaurant || !isModuleEnabled({ id: restaurant.id }, 'vouchers')) notFound()
  const [props, settings] = await Promise.all([guestPageProps(restaurant, searchParams), getVoucherSettings(restaurant.id)])
  // Without bank details nobody could pay.
  const isOpen = restaurant.vouchers_enabled && !!getPayee(restaurant)
  return <VoucherPage {...props} restaurantId={restaurant.id} offer={isOpen && settings ? voucherOffer(settings) : null} isPractice={!!settings?.practice} />
}
