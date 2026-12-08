import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getBookingsForDate } from '@/services/manager/bookings/queries'
import BookingsShell from '@/components/manager/bookings/BookingsShell'
import BookingsViews from '@/components/manager/bookings/BookingsViews'
import RequestsView from '@/components/manager/bookings/RequestsView'
import { today } from '@/lib/dates'

export default async function BookingsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('bookings')
  const { openId, date, key } = await readOpenLink(searchParams)
  if ((await searchParams).view === 'requests') return <><BookingsViews view="requests" /><RequestsView /></>
  const initialDate = date ?? today()
  const bookings = await getBookingsForDate(supabase, restaurantId, initialDate)

  return (
    <BookingsShell
      key={key}
      openId={openId}
      restaurantId={restaurantId}
      initialDate={initialDate}
      initialBookings={bookings}
    />
  )
}
