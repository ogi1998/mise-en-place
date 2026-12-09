import 'server-only'
import { AREA_WISHES } from '@/lib/bookings'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { toLanguage } from '@/lib/i18n/languages'
import { packageTexts } from '@/lib/packages'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getVoucherSettings } from '@/services/vouchers/settings'
import { bookingConfirmed, bookingMoved, bookingOff, bookingPayment, bookingReceived, bookingUnpaid, ownerBookingOff, ownerNewBooking, ownerVoucherOrdered, ownerVoucherPaid, ownerVoucherUnpaid, voucherOrdered, voucherReady, voucherUnpaid, type BookingMessageData, type VoucherMessageData } from './content'
import type { EmailContent } from './layout'
import { sendMessage } from './send'

/**
 * One function per event: who gets which message. The guest's goes first, so the owner's notice can say if it failed.
 * They load everything by id, so they can also be used to send again. Call them after the data is saved, inside
 * after() from 'next/server': the answer doesn't wait for the email, and Vercel keeps the function alive until it is out.
 *
 *   after(() => notifyNewBooking(booking.id))
 */

const RESTAURANT = `id, name, email, notify_voucher_order, notify_voucher_paid, notify_voucher_unpaid, ${BUSINESS_COLUMNS}` as const

async function loadBooking(bookingId: string) {
  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .select(`status, booking_number, booking_date, start_time, party_size, notes, allergens, language, area_wish, access_token, package_count, package_cents, paid_at, payment_due_at, package:events(name, texts), guests(first_name, last_name, email, phone), restaurants(id, slug, name, email, table_booking_enabled, notify_new_booking, notify_booking_cancelled, ${BUSINESS_COLUMNS})` as const)
    .eq('id', bookingId)
    .single()
  if (error || !data?.restaurants) {
    console.error('[messages] booking not found', bookingId, error)
    return null
  }

  const restaurant = data.restaurants
  const booking: BookingMessageData = {
    number: data.booking_number,
    date: data.booking_date,
    startTime: data.start_time,
    partySize: data.party_size,
    // Only in the owner's notice, which is Slovenian.
    area: AREA_WISHES.filter((area) => area === data.area_wish).map((area) => BOOKING_TEXTS.sl.areas[area])[0] ?? null,
    firstName: data.guests?.first_name ?? null,
    lastName: data.guests?.last_name ?? null,
    email: data.guests?.email ?? null,
    phone: data.guests?.phone ?? null,
    notes: data.notes,
    allergens: data.allergens ?? [],
    language: toLanguage(data.language),
    package: data.package && data.package_count && data.package_cents
      ? {
          name: data.package.name,
          names: Object.fromEntries(Object.entries(packageTexts(data.package.texts)).map(([language, words]) => [language, words?.name])),
          count: data.package_count, cents: data.package_cents, isPaid: !!data.paid_at, due: data.payment_due_at,
        }
      : null,
    token: data.access_token,
    bookAgainPath: restaurant.table_booking_enabled ? `/r/${restaurant.slug}/table` : null,
  }
  return { booking, restaurant, status: data.status }
}

export async function notifyNewBooking(bookingId: string) {
  const loaded = await loadBooking(bookingId)
  if (!loaded) return
  const { booking, restaurant } = loaded

  const result = booking.email && await sendMessage({
    restaurant, bookingId, audience: 'guest', type: 'booking_received', to: booking.email, language: booking.language,
    content: bookingReceived(booking, restaurant.name),
  })
  if (restaurant.email && restaurant.notify_new_booking) await sendMessage({
    restaurant, bookingId, audience: 'owner', type: 'owner_new_booking', to: restaurant.email, language: 'sl', replyTo: booking.email,
    content: ownerNewBooking(booking, result === 'sent'),
  })
}

/** Whether the guest knows: the email went out, it didn't, we have no address, or the time of the booking is over. */
export type GuestInformed = 'sent' | 'failed' | 'no_email' | 'over'

/**
 * Tells the guest what staff did. Staff wait for the answer, so they know when they have to call. Nothing is sent about a
 * booking that has already started. `message`: only for a cancellation, from staff to the guest.
 */
export async function notifyBookingAnswer(bookingId: string, type: 'booking_confirmed' | 'booking_payment' | 'booking_declined' | 'booking_cancelled', message: string | null = null): Promise<GuestInformed> {
  const loaded = await loadBooking(bookingId)
  if (!loaded) return 'failed'
  const { booking, restaurant } = loaded
  if (Date.parse(booking.startTime) <= Date.now()) return 'over'
  if (!booking.email) return 'no_email'
  const content = type === 'booking_confirmed' ? bookingConfirmed(booking, restaurant.name)
    : type === 'booking_payment' ? bookingPayment(booking, getPayee(restaurant), restaurant.name)
    : bookingOff(type, booking, restaurant.name, message)
  const result = await sendMessage({ restaurant, bookingId, audience: 'guest', type, to: booking.email, language: booking.language, content })
  return result === 'sent' ? 'sent' : 'failed'
}

/** Staff moved the booking and want the guest to know. `before`: the old start. Staff wait for the answer. */
export async function notifyBookingMoved(bookingId: string, before: string, message: string | null): Promise<GuestInformed> {
  const loaded = await loadBooking(bookingId)
  if (!loaded) return 'failed'
  const { booking, restaurant, status } = loaded
  if (Date.parse(booking.startTime) <= Date.now()) return 'over'
  if (!booking.email) return 'no_email'
  const result = await sendMessage({
    restaurant, bookingId, audience: 'guest', type: 'booking_moved', to: booking.email, language: booking.language,
    content: bookingMoved(booking, restaurant.name, { before, isRequest: status === 'requested', message }),
  })
  return result === 'sent' ? 'sent' : 'failed'
}

/** The guest cancelled themselves: only the restaurant hears about it. */
export async function notifyGuestCancelled(bookingId: string) {
  const loaded = await loadBooking(bookingId)
  if (!loaded?.restaurant.email || !loaded.restaurant.notify_booking_cancelled) return
  const { booking, restaurant } = loaded
  await sendMessage({
    restaurant, bookingId, audience: 'owner', type: 'owner_booking_cancelled', to: loaded.restaurant.email, language: 'sl', replyTo: booking.email,
    content: ownerBookingOff('cancelled', booking),
  })
}

/** The package wasn't paid in time, so the booking was cancelled. Both hear about it. */
export async function notifyBookingUnpaid(bookingId: string) {
  const loaded = await loadBooking(bookingId)
  if (!loaded) return
  const { booking, restaurant } = loaded
  const result = booking.email && await sendMessage({
    restaurant, bookingId, audience: 'guest', type: 'booking_unpaid', to: booking.email, language: booking.language, content: bookingUnpaid(booking, restaurant.name),
  })
  if (restaurant.email && restaurant.notify_booking_cancelled) await sendMessage({
    restaurant, bookingId, audience: 'owner', type: 'owner_booking_unpaid', to: restaurant.email, language: 'sl', replyTo: booking.email,
    content: ownerBookingOff('unpaid', booking, result === 'sent'),
  })
}

async function loadVoucher(voucherId: string) {
  const { data, error } = await createAdminSupabaseClient().from('vouchers').select(`*, restaurants(${RESTAURANT})` as const).eq('id', voucherId).single()
  if (error || !data?.restaurants) {
    console.error('[messages] voucher not found', voucherId, error)
    return null
  }
  const { restaurants: restaurant, ...row } = data
  const voucher = { ...row, language: toLanguage(row.language) } as unknown as VoucherMessageData
  return { voucher, restaurant, payee: getPayee(restaurant) }
}

type LoadedVoucher = NonNullable<Awaited<ReturnType<typeof loadVoucher>>>

const toBuyer = ({ voucher, restaurant }: LoadedVoucher, type: 'voucher_ordered' | 'voucher_ready' | 'voucher_unpaid', content: EmailContent) =>
  sendMessage({ restaurant, voucherId: voucher.id, audience: 'guest', type, to: voucher.buyer_email, language: voucher.language, content })

const toOwner = ({ voucher, restaurant }: LoadedVoucher, type: 'owner_voucher_ordered' | 'owner_voucher_paid' | 'owner_voucher_unpaid', content: EmailContent) =>
  sendMessage({ restaurant, voucherId: voucher.id, audience: 'owner', type, to: restaurant.email!, language: 'sl', replyTo: voucher.buyer_email, content })

export async function notifyVoucherOrdered(voucherId: string) {
  const loaded = await loadVoucher(voucherId)
  if (!loaded) return
  const { voucher, restaurant, payee } = loaded
  // Staff can switch this email off; then the order page is all the buyer gets.
  const isWanted = (await getVoucherSettings(voucher.restaurant_id))?.mail_buyer ?? true
  const result = isWanted && await toBuyer(loaded, 'voucher_ordered', voucherOrdered(voucher, payee, restaurant.name))
  if (restaurant.email && restaurant.notify_voucher_order) await toOwner(loaded, 'owner_voucher_ordered', ownerVoucherOrdered(voucher, payee, !isWanted || result === 'sent'))
}

export async function notifyVoucherPaid(voucherId: string) {
  const loaded = await loadVoucher(voucherId)
  if (!loaded) return
  const { voucher, restaurant } = loaded
  const result = await toBuyer(loaded, 'voucher_ready', voucherReady(voucher, restaurant.name))
  if (restaurant.email && restaurant.notify_voucher_paid) await toOwner(loaded, 'owner_voucher_paid', ownerVoucherPaid(voucher, result === 'sent'))
}

/** The job cancelled an order nobody paid. */
export async function notifyVoucherUnpaid(voucherId: string) {
  const loaded = await loadVoucher(voucherId)
  if (!loaded) return
  const { voucher, restaurant } = loaded
  // Empty when the guest was erased in the meantime.
  const result = voucher.buyer_email && await toBuyer(loaded, 'voucher_unpaid', voucherUnpaid(voucher, restaurant.name))
  if (restaurant.email && restaurant.notify_voucher_unpaid) await toOwner(loaded, 'owner_voucher_unpaid', ownerVoucherUnpaid(voucher, result === 'sent'))
}

/** Staff send one email themselves, so the switches in Settings don't matter. The caller checks that it fits the voucher. */
export async function sendVoucherMessage(voucherId: string, to: 'guest' | 'owner', guestInformed = true): Promise<'sent' | 'failed' | 'held'> {
  const loaded = await loadVoucher(voucherId)
  if (!loaded || (to === 'owner' && !loaded.restaurant.email)) return 'failed'
  const { voucher, restaurant, payee } = loaded
  const isPaid = voucher.status === 'paid'
  if (to === 'guest') {
    return isPaid ? toBuyer(loaded, 'voucher_ready', voucherReady(voucher, restaurant.name)) : toBuyer(loaded, 'voucher_ordered', voucherOrdered(voucher, payee, restaurant.name))
  }
  return isPaid ? toOwner(loaded, 'owner_voucher_paid', ownerVoucherPaid(voucher, guestInformed)) : toOwner(loaded, 'owner_voucher_ordered', ownerVoucherOrdered(voucher, payee, guestInformed))
}
