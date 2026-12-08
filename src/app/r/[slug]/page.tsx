import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import GuestHome from '@/components/guest/GuestHome'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { today } from '@/lib/dates'
import { isModuleEnabled } from '@/lib/modules'
import { publishedHours } from '@/lib/opening-hours'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getNextEvents } from '@/services/guest/events/queries'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'
import { getOpeningHours } from '@/services/opening-hours'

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
  const [props, events, opening] = await Promise.all([
    guestPageProps(restaurant, searchParams),
    // One more than shown, to know whether "All events" leads anywhere new.
    isModuleEnabled({ id }, 'events') ? getNextEvents(id, EVENTS + 1) : [],
    isModuleEnabled({ id }, 'opening_hours') ? getOpeningHours(createAdminSupabaseClient(), id, today()) : null,
  ])

  return (
    <GuestHome
      {...props}
      events={events.slice(0, EVENTS)}
      hasMoreEvents={events.length > EVENTS}
      hours={opening?.isSaved ? publishedHours(opening.hours, opening.closedDates, today()) : null}
      hasTables={restaurant.table_booking_enabled}
      hasVouchers={!!restaurant.vouchers_enabled && isModuleEnabled({ id }, 'vouchers')}
    />
  )
}
