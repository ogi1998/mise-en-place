import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getRestaurantBySlug, getActiveServiceAreas, getUpcomingPublicEvents } from '@/services/widget/queries'
import { notFound } from 'next/navigation'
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

  const [{ language, languages }, serviceAreas, events, opening] = await Promise.all([
    getGuestLanguage(restaurant.available_languages, searchParams),
    getActiveServiceAreas(supabase, restaurant.id),
    getUpcomingPublicEvents(supabase, restaurant.id),
    getOpeningHours(createAdminSupabaseClient(), restaurant.id, today()),
  ])

  return (
    <BookingWidgetLoader
      restaurantId={restaurant.id}
      restaurant={restaurant}
      serviceAreas={serviceAreas}
      events={events}
      closedDays={opening ? closedDays(opening.hours, opening.closedDates, today(), 366) : []}
      languages={languages}
      initialLanguage={language}
    />
  )
}