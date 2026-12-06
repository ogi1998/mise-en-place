import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { createSupabaseServerClient } from '@/lib/supabase-server'
import { getRestaurantBySlug, getActiveServiceAreas, getUpcomingPublicEvents } from '@/services/widget/queries'
import { notFound } from 'next/navigation'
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

  const [{ language, languages }, serviceAreas, events] = await Promise.all([
    getGuestLanguage(restaurant.available_languages, searchParams),
    getActiveServiceAreas(supabase, restaurant.id),
    getUpcomingPublicEvents(supabase, restaurant.id),
  ])

  return (
    <BookingWidgetLoader
      restaurantId={restaurant.id}
      restaurant={restaurant}
      serviceAreas={serviceAreas}
      events={events}
      languages={languages}
      initialLanguage={language}
    />
  )
}