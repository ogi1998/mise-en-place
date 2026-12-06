import { requireModule } from '@/lib/require-module'
import { getBookingsForDate } from '@/services/manager/bookings/queries'
import BookingsShell from '@/components/manager/bookings/BookingsShell'
import { today } from '@/lib/dates'

export default async function BookingsPage() {
  const { supabase, restaurantId } = await requireModule('bookings')
  const todayDate = today()

  const bookings = await getBookingsForDate(supabase, restaurantId, todayDate)

  return (
    <BookingsShell
      restaurantId={restaurantId}
      initialDate={todayDate}
      initialBookings={bookings}
    />
  )
}