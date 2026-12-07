import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import GuestHome from '@/components/guest/GuestHome'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { isModuleEnabled } from '@/lib/modules'
import { getNextEvents } from '@/services/guest/events/queries'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

const EVENTS = 2

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await getGuestRestaurant((await params).slug)
  return restaurant ? { title: restaurant.name, description: [restaurant.name, restaurant.city].filter(Boolean).join(' · ') } : {}
}

/** The restaurant's public home page. Which blocks it shows is fixed until the public page editor. */
export default async function GuestHomePage({ params, searchParams }: Props) {
  const restaurant = await getGuestRestaurant((await params).slug)
  if (!restaurant) notFound()
  const { id } = restaurant
  const [props, events] = await Promise.all([
    guestPageProps(restaurant, searchParams),
    // One more than shown, to know whether "All events" leads anywhere new.
    isModuleEnabled({ id }, 'events') ? getNextEvents(id, EVENTS + 1) : [],
  ])

  return (
    <GuestHome
      {...props}
      events={events.slice(0, EVENTS)}
      hasMoreEvents={events.length > EVENTS}
      hasVouchers={!!restaurant.vouchers_enabled && isModuleEnabled({ id }, 'vouchers')}
    />
  )
}
