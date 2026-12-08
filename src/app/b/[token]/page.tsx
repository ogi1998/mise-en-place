import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import BookingPage from '@/components/guest/table/BookingPage'
import { AREA_WISHES } from '@/lib/bookings'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'
import { bookingView, isBookingToken } from '@/services/guest/table/booking-view'

type Props = { params: Promise<{ token: string }>; searchParams: LanguageSearchParams }

// The address is the key: keep it out of search engines, and don't pass it on to pages the guest opens from here.
export const metadata: Metadata = { title: 'Rezervacija', robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** A guest's private link. No login: whoever has the token sees this one booking and can cancel it. Notes and allergies stay out. */
export default async function BookingStatusPage({ params, searchParams }: Props) {
  const { token } = await params
  if (!isBookingToken(token)) notFound()

  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .select('booking_number, booking_date, start_time, party_size, status, area_wish, erased_at, guests(email), restaurants(slug)')
    .eq('access_token', token)
    .maybeSingle()
  if (error) console.error('[booking page]', error.message)
  const view = data && bookingView(data, new Date())
  const restaurant = data?.restaurants && await getGuestRestaurant(data.restaurants.slug)
  if (!view || !restaurant) notFound()

  return (
    <BookingPage
      {...await guestPageProps(restaurant, searchParams)}
      token={token}
      view={view}
      booking={{
        number: data.booking_number, date: data.booking_date, startTime: data.start_time, party: data.party_size,
        area: AREA_WISHES.find((area) => area === data.area_wish) ?? null, email: data.guests?.email ?? null,
      }}
    />
  )
}
