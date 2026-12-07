import BookingsTile from '@/components/manager/dashboard/BookingsTile'
import EventsTile from '@/components/manager/dashboard/EventsTile'
import { DateText } from '@/components/manager/layout/Preferences'
import { PublicPageAction } from '@/components/manager/ui/PublicPage'
import { Figure } from '@/components/manager/ui/Tile'
import { addDays, today } from '@/lib/dates'
import { isModuleEnabled } from '@/lib/modules'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getCancellationCount, getTodayBookings, getUpcomingBookings } from '@/services/manager/dashboard/queries'
import { getGreeting } from '@/services/manager/dashboard/utils'
import { getEvents } from '@/services/manager/events/queries'

/** Home. "Needs you" (#67) and the vouchers tile (#72) join the tiles later. */
export default async function DashboardPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const openedAt = new Date().getTime()
  const todayDate = today()
  const hasEvents = isModuleEnabled({ id: restaurantId }, 'events')

  const [{ data: profile }, todayBookings, nextBookings, cancellations, events, { data: restaurant }] = await Promise.all([
    supabase.from('profiles').select('first_name').eq('restaurant_id', restaurantId).single(),
    getTodayBookings(supabase, restaurantId, todayDate),
    getUpcomingBookings(supabase, restaurantId, addDays(todayDate, 1), addDays(todayDate, 5)),
    getCancellationCount(supabase, restaurantId, todayDate),
    hasEvents ? getEvents(supabase, restaurantId) : null,
    supabase.from('restaurants').select('slug').eq('id', restaurantId).single(),
  ])

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-6">
      {restaurant && <PublicPageAction slug={restaurant.slug} />}
      <header>
        <p className="text-ui text-muted"><DateText value={todayDate} weekday="long" month="long" year={false} /></p>
        <h1 className="mt-1.5 text-[28px] leading-tight font-semibold tracking-tight text-ink">
          Good {getGreeting()}{profile?.first_name ? `, ${profile.first_name}` : ''}. <span className="text-quiet">Here is today at a glance.</span>
        </h1>
      </header>

      <section aria-label="Today in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Bookings today" value={todayBookings.length} />
        <Figure label="Guests today" value={todayBookings.reduce((sum, booking) => sum + booking.party_size, 0)} />
        <Figure label="Waiting for your answer" value={todayBookings.filter((booking) => booking.status === 'requested').length} />
        <Figure label="Cancelled or no-show" value={cancellations} />
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-4">
        <BookingsTile which="today" bookings={todayBookings} openedAt={openedAt} />
        {hasEvents && <EventsTile events={events} openedAt={openedAt} />}
        <BookingsTile which="next" bookings={nextBookings} openedAt={openedAt} />
      </div>
    </div>
  )
}
