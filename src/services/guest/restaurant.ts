import 'server-only'
import { cache } from 'react'
import { cookies } from 'next/headers'
import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { GUEST_THEME_COOKIE, toGuestTheme } from '@/lib/guest-theme'
import { BUSINESS_COLUMNS } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/**
 * The restaurant of a guest page under /r/[slug]. Not read with the visitor's own client: a signed-in manager would see
 * other restaurants differently than guests do. Never pass the whole row to the page, it has the bank details.
 */
export const getGuestRestaurant = cache(async (slug: string) => {
  const { data, error } = await createAdminSupabaseClient()
    .from('restaurants')
    .select(`id, slug, name, phone, email, available_languages, vouchers_enabled, table_booking_enabled, ${BUSINESS_COLUMNS}` as const)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
  if (error) console.error('[getGuestRestaurant]', error)
  return data
})

type GuestRestaurantRow = NonNullable<Awaited<ReturnType<typeof getGuestRestaurant>>>

/** What every guest page gets: contact, language and light or dark. */
export async function guestPageProps({ slug, name, phone, email, address, postal_code, city, available_languages }: GuestRestaurantRow, searchParams: LanguageSearchParams) {
  const [{ language, languages }, cookieStore] = await Promise.all([getGuestLanguage(available_languages, searchParams), cookies()])
  return {
    slug,
    restaurant: { name, phone, email, address, postal_code, city },
    languages,
    initialLanguage: language,
    initialTheme: toGuestTheme(cookieStore.get(GUEST_THEME_COOKIE)?.value),
  }
}
