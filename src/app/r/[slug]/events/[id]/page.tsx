import { cache } from 'react'
import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import EventPage from '@/components/guest/events/EventPage'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { isModuleEnabled } from '@/lib/modules'
import { getPayee } from '@/lib/payments/bank-transfer'
import { bookableEvent } from '@/services/guest/events/booking'
import { getBookableRow } from '@/services/guest/events/queries'
import { shorten } from '@/services/guest/events/view'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'

type Props = { params: Promise<{ slug: string; id: string }>; searchParams: LanguageSearchParams }

const load = cache(async (slug: string, id: string) => {
  const restaurant = await getGuestRestaurant(slug)
  if (!restaurant || !isModuleEnabled({ id: restaurant.id }, 'events') || !z.guid().safeParse(id).success) return null
  const row = await getBookableRow(restaurant.id, id)
  return { restaurant, event: row && bookableEvent(row, !!getPayee(restaurant), new Date()) }
})

/** For the preview when the link is shared. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, id } = await params
  const loaded = await load(slug, id)
  if (!loaded?.event) return {}
  const { event, restaurant } = loaded
  const description = event.texts.sl?.text ? shorten(event.texts.sl.text, 160) : restaurant.name
  return { title: `${event.name} · ${restaurant.name}`, description, openGraph: { title: event.name, description, siteName: restaurant.name, images: event.pictures.slice(0, 1) } }
}

export default async function GuestEventPage({ params, searchParams }: Props) {
  const { slug, id } = await params
  const loaded = await load(slug, id)
  if (!loaded) notFound()
  // Over, cancelled or private: an old link shouldn't be a dead end, and doesn't tell which it is.
  if (!loaded.event) redirect(`/r/${slug}/events`)
  return <EventPage {...await guestPageProps(loaded.restaurant, searchParams)} event={loaded.event} />
}
