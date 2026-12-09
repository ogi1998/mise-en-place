import { redirect } from 'next/navigation'
import { isModuleEnabled } from '@/lib/modules'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getBookingsForDate } from '@/services/manager/bookings/queries'
import BookingsShell from '@/components/manager/bookings/BookingsShell'
import BookingsViews from '@/components/manager/bookings/BookingsViews'
import RequestsView from '@/components/manager/bookings/RequestsView'
import { today } from '@/lib/dates'

export default async function BookingsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  // Hidden (#147): older links, e.g. in owner emails, open the day or booking on the Timetable.
  if (!isModuleEnabled({ id: (await requireRestaurant()).restaurantId }, 'bookings_list')) {
    const { openId, date } = await readOpenLink(searchParams)
    const { at } = await searchParams
    redirect(`/timetable?${new URLSearchParams({ ...(date && { date }), ...(openId && { open: openId, at: typeof at === 'string' ? at : '0' }) })}`)
  }
  const { supabase, restaurantId } = await requireModule('bookings_list')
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
