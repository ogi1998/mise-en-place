import type { SupabaseClient } from '@supabase/supabase-js'
import { bookingArea } from '@/lib/bookings'
import type { Database } from '@/types/supabase'
import { signupLabel, type Signup } from '@/services/manager/events/signups'
import { joinPeople, recordIds, toGuest, type Person } from './people'
import type { BookEntry, Contact, Guest, GuestHistory } from './types'

type Client = SupabaseClient<Database>

async function getPeople(supabase: Client): Promise<Person[] | null> {
  const { data, error } = await supabase.rpc('guest_book_data')
  if (error || !data) {
    console.error('[getPeople]', error)
    return null
  }
  const { book, contacts } = data as unknown as { book: BookEntry[]; contacts: Contact[] }
  return joinPeople(book, contacts)
}

/** Everyone the signed-in manager's restaurant knows; null when they couldn't be loaded. */
export async function getGuests(supabase: Client): Promise<Guest[] | null> {
  return (await getPeople(supabase))?.map(toGuest) ?? null
}

/** The person behind any of their records. `undefined` = nobody, `null` = couldn't be loaded. */
export async function getPerson(supabase: Client, id: string): Promise<Person | null | undefined> {
  const people = await getPeople(supabase)
  return people && people.find((person) => toGuest(person).ids.includes(id))
}

function voucherTitle({ type, courses }: { type: string; courses: number | null }): string {
  if (type === 'experience_menu') return courses ? `${courses}-course menu` : 'Menu'
  return { value: 'Value voucher', wine_pairing: 'Wine pairing', hotel_addon: 'Hotel stay' }[type] ?? 'Voucher'
}

// Ids travel in the address of the request, which can't be endless.
const MAX_IDS = 150

/** The person's bookings, vouchers and event signups; null when they couldn't be loaded. */
export async function getHistory(supabase: Client, restaurantId: string, person: Person): Promise<GuestHistory | null> {
  const ids = (source: Contact['source']) => recordIds(person, source).slice(0, MAX_IDS)
  const [bookings, vouchers, signups] = await Promise.all([
    supabase.from('bookings').select('id, booking_number, booking_date, start_time, party_size, status, notes, area_wish, package_count, package_cents, paid_at, payment_due_at, package:events(name), service_areas(name)')
      .eq('restaurant_id', restaurantId).in('guest_id', ids('booking')).order('start_time', { ascending: false }),
    supabase.from('vouchers').select('id, code, type, courses, amount, status, expires_at, created_at')
      .eq('restaurant_id', restaurantId).in('id', ids('voucher')).order('created_at', { ascending: false }),
    supabase.from('event_signups').select('id, event_id, reference, places, state, payment_method, paid_at, checked_in_at, created_at, events(name, date, price_mode)')
      .eq('restaurant_id', restaurantId).in('id', ids('signup')).order('created_at', { ascending: false }),
  ])
  const error = bookings.error ?? vouchers.error ?? signups.error
  if (error) console.error('[getHistory]', error)
  if (!bookings.data || !vouchers.data || !signups.data) return null

  const now = Date.now()
  return {
    bookings: bookings.data.map((booking) => ({
      id: booking.id, number: booking.booking_number, date: booking.booking_date, start: booking.start_time, guests: booking.party_size,
      status: booking.status, area: bookingArea(booking), notes: booking.notes,
      package: booking.package, package_count: booking.package_count, package_cents: booking.package_cents, paid_at: booking.paid_at, payment_due_at: booking.payment_due_at,
    })),
    vouchers: vouchers.data.map((voucher) => ({
      id: voucher.id, code: voucher.code, title: voucherTitle(voucher), amount: voucher.amount, created_at: voucher.created_at,
      status: voucher.status === 'active' && voucher.expires_at && Date.parse(voucher.expires_at) < now ? 'expired' : voucher.status,
    })),
    signups: signups.data
      .map(({ events: event, ...signup }) => ({
        id: signup.id, event_id: signup.event_id, reference: signup.reference, event: event?.name ?? 'Event', date: event?.date ?? null, places: signup.places,
        ...signupLabel(signup as Pick<Signup, 'state' | 'payment_method' | 'paid_at' | 'checked_in_at'>, event?.price_mode === 'free'),
      }))
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  }
}
