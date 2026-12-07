import { cache } from 'react'
import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import GuestHome from '@/components/guest/GuestHome'
import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { GUEST_THEME_COOKIE, toGuestTheme } from '@/lib/guest-theme'
import { isModuleEnabled } from '@/lib/modules'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getNextEvents } from '@/services/guest/events/queries'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

// Not the visitor's own client: a signed-in manager would see other restaurants differently than guests do.
const getRestaurant = cache(async (slug: string) => {
  const { data, error } = await createAdminSupabaseClient()
    .from('restaurants')
    .select('id, name, phone, email, address, postal_code, city, available_languages, vouchers_enabled')
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (error) console.error('[guest home]', error)
  return data
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const restaurant = await getRestaurant((await params).slug)
  return restaurant ? { title: restaurant.name, description: [restaurant.name, restaurant.city].filter(Boolean).join(' · ') } : {}
}

/** The restaurant's public home page. The next 2 events; which blocks it shows is fixed until the public page editor. */
export default async function GuestHomePage({ params, searchParams }: Props) {
  const { slug } = await params
  const restaurant = await getRestaurant(slug)
  if (!restaurant) notFound()

  const { id, name, phone, email, address, postal_code, city } = restaurant
  const [{ language, languages }, events, cookieStore] = await Promise.all([
    getGuestLanguage(restaurant.available_languages, searchParams),
    isModuleEnabled({ id }, 'events') ? getNextEvents(id, 2) : [],
    cookies(),
  ])

  return (
    <GuestHome
      slug={slug}
      restaurant={{ name, phone, email, address, postal_code, city }}
      events={events}
      hasVouchers={!!restaurant.vouchers_enabled && isModuleEnabled({ id }, 'vouchers')}
      languages={languages}
      initialLanguage={language}
      initialTheme={toGuestTheme(cookieStore.get(GUEST_THEME_COOKIE)?.value)}
    />
  )
}
