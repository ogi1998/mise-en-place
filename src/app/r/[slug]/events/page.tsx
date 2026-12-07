import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import EventsList from '@/components/guest/events/EventsList'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { isModuleEnabled } from '@/lib/modules'
import { getNextEvents } from '@/services/guest/events/queries'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await getGuestRestaurant((await params).slug)
  return restaurant ? { title: restaurant.name } : {}
}

export default async function GuestEventsPage({ params, searchParams }: Props) {
  const restaurant = await getGuestRestaurant((await params).slug)
  if (!restaurant || !isModuleEnabled({ id: restaurant.id }, 'events')) notFound()
  const [props, events] = await Promise.all([guestPageProps(restaurant, searchParams), getNextEvents(restaurant.id, 100)])
  return <EventsList {...props} events={events} />
}
