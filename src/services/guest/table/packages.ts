import 'server-only'
import { HOLDS_PLACE } from '@/lib/bookings'
import { dayOfWeek } from '@/lib/dates'
import { guestPackage, type GuestPackage } from '@/lib/packages'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'

/** The packages of a date, sold out ones too. Without them guests can still book a table, so an error gives none. */
export async function getPackages(restaurantId: string, date: string): Promise<GuestPackage[]> {
  const supabase = createAdminSupabaseClient()
  const { data, error } = await supabase
    .from('events')
    .select('id, name, texts, pictures, kind, status, price_cents, people_per_package, weekdays, valid_from, valid_until, daily_limit, closes_hours')
    .eq('restaurant_id', restaurantId)
    .eq('kind', 'package')
    .eq('status', 'published')
    .lte('valid_from', date)
    .gte('valid_until', date)
    .contains('weekdays', [dayOfWeek(date)])
    .order('price_cents')
    .order('id')
  if (error) console.error('[getPackages]', error)
  if (!data?.length) return []

  const booked = await supabase.from('bookings').select('package_id, package_count').eq('restaurant_id', restaurantId).eq('booking_date', date).in('package_id', data.map(({ id }) => id)).in('status', HOLDS_PLACE)
  if (booked.error) {
    console.error('[getPackages] booked', booked.error)
    return []
  }
  const now = new Date()
  const taken = (id: string) => booked.data.reduce((sum, booking) => sum + (booking.package_id === id ? booking.package_count ?? 0 : 0), 0)
  return data.map((row) => guestPackage(row, taken(row.id), date, now)).filter((found) => found !== null)
}
