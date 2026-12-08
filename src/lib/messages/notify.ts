import 'server-only'
import { AREA_WISHES } from '@/lib/bookings'
import { BOOKING_TEXTS } from '@/lib/i18n/booking'
import { toLanguage } from '@/lib/i18n/languages'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import type { Voucher } from '@/services/manager/vouchers/types'
import { bookingReceived, ownerBookingCancelled, ownerNewBooking, ownerVoucherOrdered, ownerVoucherPaid, voucherOrdered, voucherReady, type BookingMessageData } from './content'
import { sendMessage } from './send'

/**
 * One function per event: who gets which message. The guest's goes first, so the owner's notice can say if it failed.
 * They load everything by id, so they can also be used to send again. Call them after the data is saved, inside
 * after() from 'next/server': the answer doesn't wait for the email, and Vercel keeps the function alive until it is out.
 *
 *   after(() => notifyNewBooking(booking.id))
 */

const RESTAURANT = `id, name, email, notify_voucher_order, notify_voucher_paid, ${BUSINESS_COLUMNS}` as const

async function loadBooking(bookingId: string) {
  const { data, error } = await createAdminSupabaseClient()
    .from('bookings')
    .select('booking_number, booking_date, start_time, party_size, notes, allergens, language, area_wish, access_token, guests(first_name, last_name, email, phone), restaurants(id, name, email, notify_new_booking, notify_booking_cancelled)')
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
    token: data.access_token,
  }
  return { booking, restaurant }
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

/** The guest cancelled themselves: only the restaurant hears about it. */
export async function notifyGuestCancelled(bookingId: string) {
  const loaded = await loadBooking(bookingId)
  if (!loaded?.restaurant.email || !loaded.restaurant.notify_booking_cancelled) return
  const { booking, restaurant } = loaded
  await sendMessage({
    restaurant, bookingId, audience: 'owner', type: 'owner_booking_cancelled', to: loaded.restaurant.email, language: 'sl', replyTo: booking.email,
    content: ownerBookingCancelled(booking),
  })
}

async function loadVoucher(voucherId: string) {
  const { data, error } = await createAdminSupabaseClient().from('vouchers').select(`*, restaurants(${RESTAURANT})` as const).eq('id', voucherId).single()
  if (error || !data?.restaurants) {
    console.error('[messages] voucher not found', voucherId, error)
    return null
  }
  const { restaurants: restaurant, ...row } = data
  const voucher = { ...row, language: toLanguage(row.language) } as Voucher
  return { voucher, restaurant, payee: getPayee(restaurant) }
}

export async function notifyVoucherOrdered(voucherId: string) {
  const loaded = await loadVoucher(voucherId)
  if (!loaded) return
  const { voucher, restaurant, payee } = loaded

  const result = await sendMessage({
    restaurant, voucherId, audience: 'guest', type: 'voucher_ordered', to: voucher.buyer_email, language: voucher.language,
    content: voucherOrdered(voucher, payee, restaurant.name),
  })
  if (restaurant.email && restaurant.notify_voucher_order) await sendMessage({
    restaurant, voucherId, audience: 'owner', type: 'owner_voucher_ordered', to: restaurant.email, language: 'sl', replyTo: voucher.buyer_email,
    content: ownerVoucherOrdered(voucher, payee, result === 'sent'),
  })
}

export async function notifyVoucherPaid(voucherId: string) {
  const loaded = await loadVoucher(voucherId)
  if (!loaded) return
  const { voucher, restaurant } = loaded

  const result = await sendMessage({
    restaurant, voucherId, audience: 'guest', type: 'voucher_ready', to: voucher.buyer_email, language: voucher.language,
    content: voucherReady(voucher, restaurant.name),
  })
  if (restaurant.email && restaurant.notify_voucher_paid) await sendMessage({
    restaurant, voucherId, audience: 'owner', type: 'owner_voucher_paid', to: restaurant.email, language: 'sl', replyTo: voucher.buyer_email,
    content: ownerVoucherPaid(voucher, result === 'sent'),
  })
}
