import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { Voucher } from './types'

export const VOUCHER_COLUMNS =
  'id, restaurant_id, type, amount, courses, guests, wines, wine_guests, nights, price_cents, price_parts, pay_until, hotel_addon, delivery_type, delivery_address, buyer_name, buyer_email, buyer_phone, recipient_name, dedication, order_number, voucher_number, code, is_gift, is_practice, language, status, paid_on, issued_at, expires_at, redeemed_at, redeemed_by_guest_id, voided_at, void_reason, seller, receipt, lines, created_at, updated_at'

export async function getVouchers(supabase: SupabaseClient, restaurantId: string): Promise<Voucher[]> {
  const { data, error } = await supabase
    .from('vouchers')
    .select(VOUCHER_COLUMNS)
    .eq('restaurant_id', restaurantId)
    .order('created_at', { ascending: false })
  if (error) console.error('[getVouchers]', error)
  return (data ?? []) as Voucher[]
}

type Order = Pick<
  Voucher,
  'type' | 'amount' | 'price_cents' | 'lines' | 'courses' | 'wines' | 'wine_guests' | 'hotel_addon' | 'delivery_type' | 'delivery_address' | 'buyer_name' | 'buyer_email' | 'buyer_phone' | 'recipient_name' | 'dedication'
> & Partial<Pick<Voucher, 'language'>>

/** An order by staff that waits for the payment. Only with the secret key, after the caller's own checks. The database gives the number. */
export async function orderVoucher(admin: SupabaseClient, restaurantId: string, order: Order): Promise<Voucher | null> {
  const { data, error } = await admin.from('vouchers').insert({ ...order, restaurant_id: restaurantId, status: 'awaiting_payment' }).select(VOUCHER_COLUMNS).single()
  if (error) console.error('[orderVoucher]', error)
  return data as Voucher | null
}

export const VOUCHER_CHANGED = 'This is not possible any more; someone has changed the voucher. Reload the page to see it.'

/** What went wrong, for staff; the real error goes to the log. */
export function voucherErrorMessage(error: PostgrestError): string {
  if (error.message === 'voucher_is_fixed') return 'This voucher is paid, so what was bought can’t change any more.'
  if (error.message === 'voucher_first_number_missing') return 'First set your first voucher number in Settings › Gift vouchers.'
  if (error.message === 'voucher_paid_before_start') return 'The payment day is before you started with this app, so it can’t get a number here.'
  if (error.message === 'voucher_paid_in_future') return 'The payment day can’t be in the future.'
  if (error.message === 'voucher_status_not_allowed') return VOUCHER_CHANGED
  console.error('[vouchers]', error)
  return 'Not saved. Please try again.'
}
