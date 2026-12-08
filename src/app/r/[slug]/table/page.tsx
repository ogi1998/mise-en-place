import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import TablePage from '@/components/guest/table/TablePage'
import { ONLINE_DAYS } from '@/lib/bookings'
import { addDays, minutesOfDay, today } from '@/lib/dates'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { isModuleEnabled } from '@/lib/modules'
import { openDays } from '@/lib/opening-hours'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getRestaurantEvents } from '@/services/guest/events/queries'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'
import { getOpeningHours } from '@/services/opening-hours'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await getGuestRestaurant((await params).slug)
  return restaurant ? { title: restaurant.name } : {}
}

export default async function GuestTablePage({ params, searchParams }: Props) {
  const restaurant = await getGuestRestaurant((await params).slug)
  if (!restaurant) notFound()
  const date = today()
  const until = addDays(date, ONLINE_DAYS)
  const [props, opening, events] = await Promise.all([
    guestPageProps(restaurant, searchParams),
    getOpeningHours(createAdminSupabaseClient(), restaurant.id, date),
    isModuleEnabled({ id: restaurant.id }, 'events') ? getRestaurantEvents(restaurant.id, date, until) : [],
  ])
  const eventDays = events.map((event) => event.date)
  const open = opening ? openDays(opening.hours, opening.closedDates, date, minutesOfDay(), ONLINE_DAYS + 1) : []
  return (
    <TablePage
      {...props}
      restaurantId={restaurant.id}
      isOn={restaurant.table_booking_enabled}
      // An event may be on a day when the restaurant is otherwise closed.
      days={[...new Set([...open, ...eventDays])].sort()}
      eventDays={eventDays}
      today={date}
    />
  )
}
