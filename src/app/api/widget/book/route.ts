import { after, NextRequest, NextResponse } from 'next/server'
import { bookingTimes, DAY_FULL, PACKAGE_FULL, STANDARD_MINUTES } from '@/lib/bookings'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { notifyNewBooking } from '@/lib/messages/notify'
import { mostPackages, packagesFor } from '@/lib/packages'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { endWidgetLogin, getWidgetUser } from '@/lib/widget-auth'
import { bookingRequestSchema } from '@/schemas/guest/booking'
import { getAvailability } from '@/services/guest/table/availability'
import { bookingPath } from '@/services/guest/table/booking-view'
import { saveGuest } from '@/services/guest/table/guests'
import { timeToMinutes } from '@/services/guest/table/times'

const failed = (status = 500) => NextResponse.json({ error: 'Booking failed' }, { status })
/** What the page says: the day is full, online booking is off, the time is gone, or the package isn't on offer like this. */
const refuse = (reason: 'full' | 'off' | 'taken' | 'package') => NextResponse.json({ reason }, { status: 409 })

/**
 * A guest asks for a table; staff confirm or decline it. Needs a login (email code or Google): without it anyone could book
 * with someone else's email. One login is good for one booking. 201 { path }: the guest's private link · 401 sign in again · 409 { reason }
 */
export async function POST(req: NextRequest) {
  const parsed = bookingRequestSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return failed(400)
  const { restaurant_id, area_wish, party_size, booking_date, slot_time, first_name, last_name, phone, notes, allergens, newsletter, package: ordered } = parsed.data

  const user = await getWidgetUser(req)
  if (!user) return failed(401)

  // Only what the page offers: a time of the opening hours with room for the party, and an area only when guests are asked.
  const availability = await getAvailability(restaurant_id, booking_date, party_size)
  if (!availability) return failed()
  if (availability.reason === 'full' || availability.reason === 'off') return refuse(availability.reason)
  const times = bookingTimes(booking_date, timeToMinutes(slot_time), STANDARD_MINUTES)
  const isOffered = availability.meals.some((meal) => meal.times.includes(slot_time)) && (!area_wish || availability.areas.includes(area_wish))
  if (!times || !isOffered) return refuse('taken')
  const offered = ordered && packagesFor(availability.packages, party_size, slot_time).find(({ id }) => id === ordered.id)
  if (ordered && (!offered || offered.priceCents !== ordered.price_cents || ordered.count > mostPackages(offered, party_size))) return refuse('package')

  const supabase = createAdminSupabaseClient()
  const [guestId, { data: restaurant }] = await Promise.all([
    saveGuest(user, { first_name, last_name, phone, allergens }),
    supabase.from('restaurants').select('available_languages').eq('id', restaurant_id).single(),
  ])
  if (!guestId || !restaurant) return failed()

  const { data, error } = await supabase
    .from('bookings')
    .insert({
      ...times, restaurant_id, guest_id: guestId, party_size, booking_date, notes, allergens, area_wish, newsletter,
      ...(ordered && { package_id: ordered.id, package_count: ordered.count, package_cents: ordered.count * ordered.price_cents }),
      consent_at: new Date().toISOString(),
      status: 'requested',
      source: 'online',
      language: pickLanguage(enabledLanguages(restaurant.available_languages), parsed.data.language),
    })
    .select('id, access_token, language')
    .single()
  // Someone else took the last places since the check above.
  if (error?.message.includes(DAY_FULL)) return refuse('full')
  if (error?.message.includes(PACKAGE_FULL)) return refuse('package')
  if (error) {
    console.error('[widget/book]', error)
    return failed()
  }

  await endWidgetLogin(req)
  after(() => notifyNewBooking(data.id))
  return NextResponse.json({ path: `${bookingPath(data.access_token)}?lang=${data.language}` }, { status: 201 })
}
