import BookingsTile from '@/components/manager/dashboard/BookingsTile'
import EventsTile from '@/components/manager/dashboard/EventsTile'
import NeedsYou, { OpenRequestsFigure } from '@/components/manager/dashboard/NeedsYou'
import VouchersTile from '@/components/manager/dashboard/VouchersTile'
import { DateText } from '@/components/manager/layout/Preferences'
import { NewReservationAction } from '@/components/manager/ui/NewReservation'
import { PublicPageAction } from '@/components/manager/ui/PublicPage'
import { Figure } from '@/components/manager/ui/Tile'
import { guestsOf } from '@/lib/bookings'
import { addDays, today } from '@/lib/dates'
import { isModuleEnabled } from '@/lib/modules'
import { plural } from '@/lib/plural'
import { requireRestaurant } from '@/lib/require-restaurant'
import { eventGuests, getEventGuests, getGuestLimit, limitOf } from '@/services/bookings/guest-limit'
import { getCancellationCount, getTodayBookings, getUpcomingBookings } from '@/services/manager/dashboard/queries'
import { getGreeting } from '@/services/manager/dashboard/utils'
import { getEvents } from '@/services/manager/events/queries'
import { getVouchersToday } from '@/services/manager/vouchers/queries'
import { getVoucherNumbers } from '@/services/vouchers/settings'

export default async function DashboardPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const openedAt = new Date().getTime()
  const todayDate = today()
  const hasBookings = isModuleEnabled({ id: restaurantId }, 'bookings')
  const hasEvents = isModuleEnabled({ id: restaurantId }, 'events')
  const hasVouchers = isModuleEnabled({ id: restaurantId }, 'vouchers')

  const [{ data: profile }, todayBookings, nextBookings, cancellations, events, { data: restaurant }, limit, eventsOfDay, vouchers, voucherNumbers] = await Promise.all([
    supabase.from('profiles').select('first_name').eq('restaurant_id', restaurantId).single(),
    getTodayBookings(supabase, restaurantId, todayDate),
    getUpcomingBookings(supabase, restaurantId, addDays(todayDate, 1), addDays(todayDate, 5)),
    getCancellationCount(supabase, restaurantId, todayDate),
    hasEvents ? getEvents(supabase, restaurantId) : null,
    supabase.from('restaurants').select('slug').eq('id', restaurantId).single(),
    getGuestLimit(supabase, restaurantId, todayDate),
    getEventGuests(supabase, restaurantId, todayDate),
    hasVouchers ? getVouchersToday(supabase, restaurantId, todayDate) : null,
    hasVouchers ? getVoucherNumbers(restaurantId) : null,
  ])
  const guests = guestsOf(todayBookings) + eventGuests(eventsOfDay ?? [])
  const left = limit && limitOf(limit) - guests

  return (
    <div className="mx-auto flex max-w-[1320px] flex-col gap-6">
      {restaurant && <PublicPageAction slug={restaurant.slug} />}
      {hasBookings && isModuleEnabled({ id: restaurantId }, 'timetable') && <NewReservationAction />}
      <header>
        <p className="text-ui text-muted"><DateText value={todayDate} weekday="long" month="long" year={false} /></p>
        <h1 className="mt-1.5 text-[28px] leading-tight font-semibold tracking-tight text-ink">
          Good {getGreeting()}{profile?.first_name ? `, ${profile.first_name}` : ''}. <span className="text-quiet">Here is today at a glance.</span>
        </h1>
      </header>

      <section aria-label="Today in numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Bookings today" value={todayBookings.length} />
        <Figure
          label="Guests today"
          value={guests}
          unit={limit ? `of ${limitOf(limit)}` : undefined}
          note={left === null ? undefined : left < 0 ? `${-left} over the limit` : left === 0 ? 'Full' : `${plural(left, 'place')} left`}
        />
        {hasBookings && <OpenRequestsFigure />}
        <Figure label="Cancelled or no-show" value={cancellations} />
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] items-start gap-4">
        {hasBookings && <NeedsYou />}
        <BookingsTile which="today" bookings={todayBookings} openedAt={openedAt} />
        {hasEvents && <EventsTile events={events} openedAt={openedAt} />}
        {hasVouchers && <VouchersTile vouchers={vouchers} nextNumber={voucherNumbers?.next ?? null} openedAt={openedAt} />}
        <BookingsTile which="next" bookings={nextBookings} openedAt={openedAt} />
      </div>
    </div>
  )
}
