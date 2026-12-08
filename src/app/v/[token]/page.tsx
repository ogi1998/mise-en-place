import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import TicketExpired from '@/components/guest/vouchers/TicketExpired'
import TicketPage from '@/components/guest/vouchers/TicketPage'
import type { LanguageSearchParams } from '@/lib/guest-language'
import { getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getGuestRestaurant, guestPageProps } from '@/services/guest/restaurant'
import { isVoucherToken, ticketState } from '@/services/guest/vouchers/ticket'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import type { Voucher } from '@/services/manager/vouchers/types'
import { voucherDocuments } from '@/services/vouchers/documents'

type Props = { params: Promise<{ token: string }>; searchParams: LanguageSearchParams }

// The address is the key: keep it out of search engines, and don't pass it on to pages the guest opens from here.
export const metadata: Metadata = { title: 'Darilni bon', robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** A guest's private link: how to pay, the papers, and later the voucher number. No login; address and dedication stay out of the page. */
export default async function VoucherTicketPage({ params, searchParams }: Props) {
  const { token } = await params
  if (!isVoucherToken(token)) notFound()

  const { data, error } = await createAdminSupabaseClient()
    .from('vouchers')
    .select('type, amount, courses, wines, wine_guests, guests, nights, hotel_addon, delivery_type, price_cents, order_number, voucher_number, code, status, is_practice, buyer_name, created_at, pay_until, expires_at, voided_at, erased_at, is_gift, seller, receipt, restaurants(slug)')
    .eq('access_token', token)
    .maybeSingle()
  if (error) console.error('[voucher page]', error.message)
  const state = data && ticketState(data, new Date())
  const restaurant = data?.restaurants && await getGuestRestaurant(data.restaurants.slug)
  if (!state || !restaurant) notFound()
  const props = await guestPageProps(restaurant, searchParams)
  if (state === 'expired') return <TicketExpired {...props} />
  const voucher = data as unknown as Voucher

  return (
    <TicketPage
      {...props}
      token={token}
      documents={voucherDocuments(voucher)}
      state={state}
      voucher={{
        type: voucher.type, amount: voucher.amount, courses: voucher.courses, wines: voucher.wines, wine_guests: voucher.wine_guests, guests: voucher.guests, nights: voucher.nights,
        hotel_addon: voucher.hotel_addon, delivery_type: voucher.delivery_type, price_cents: voucher.price_cents, order_number: voucher.order_number, voucher_number: voucher.voucher_number,
        expires_at: voucher.expires_at, is_practice: voucher.is_practice,
      }}
      payment={state === 'awaiting_payment' ? { payee: getPayee(restaurant), payerName: voucher.buyer_name, details: voucherPayment(voucher) } : null}
    />
  )
}
