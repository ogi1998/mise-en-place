import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getRestaurantBySlug, getUpcomingPublicEvents } from '@/services/widget/queries'
import { notFound } from 'next/navigation'
import { ONLINE_DAYS } from '@/lib/bookings'
import { today } from '@/lib/dates'
import { closedDays } from '@/lib/opening-hours'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getOpeningHours } from '@/services/opening-hours'
import BookingWidgetLoader from '@/components/widget/BookingWidgetLoader'

type Props = {
  params: Promise<{ slug: string }>
  searchParams: LanguageSearchParams
}

export default async function WidgetPage({ params, searchParams }: Props) {
  const { slug } = await params
  const supabase = await createSupabaseServerClient()

  const restaurant = await getRestaurantBySlug(supabase, slug)
  if (!restaurant) notFound()

  const [{ language, languages }, events, opening] = await Promise.all([
    getGuestLanguage(restaurant.available_languages, searchParams),
    getUpcomingPublicEvents(supabase, restaurant.id),
    getOpeningHours(createAdminSupabaseClient(), restaurant.id, today()),
  ])

  return (
    <BookingWidgetLoader
      restaurantId={restaurant.id}
      restaurant={restaurant}
      events={events}
      closedDays={opening ? closedDays(opening.hours, opening.closedDates, today(), ONLINE_DAYS + 1) : []}
      languages={languages}
      initialLanguage={language}
    />
  )
}