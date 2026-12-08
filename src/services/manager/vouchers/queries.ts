import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import type { VoucherOffer } from '@/lib/voucher-settings'
import { readDraft, type SavedDraft } from './draft'
import { voucherFigures } from './list'
import type { Voucher } from './types'

export const VOUCHER_COLUMNS =
  'id, restaurant_id, type, amount, courses, guests, wines, wine_guests, nights, price_cents, price_parts, pay_until, hotel_addon, delivery_type, delivery_address, buyer_name, buyer_email, buyer_phone, buyer_note, recipient_name, dedication, order_number, voucher_number, code, is_gift, is_practice, language, status, paid_on, paid_note, issued_at, expires_at, redeemed_at, redeemed_by_guest_id, voided_at, void_reason, seller, receipt, lines, created_at, updated_at'

/** Newest first; null when they couldn't be loaded. */
export async function getVouchers(supabase: SupabaseClient, restaurantId: string): Promise<Voucher[] | null> {
  const vouchers: Voucher[] = []
  // The API gives 1000 rows at most, and the totals need all of them.
  for (;;) {
    const { data, error } = await supabase
      .from('vouchers')
      .select(VOUCHER_COLUMNS)
      .eq('restaurant_id', restaurantId)
      .order('created_at', { ascending: false })
      .order('id')
      .range(vouchers.length, vouchers.length + 999)
    if (error) {
      console.error('[getVouchers]', error)
      return null
    }
    vouchers.push(...(data as Voucher[]))
    if (data.length < 1000) return vouchers
  }
}

export type VouchersToday = { sold: { count: number; cents: number }; newest: Voucher[] }

/** For Home: what was paid today and the three newest, without samples. null when they couldn't be loaded. */
export async function getVouchersToday(supabase: SupabaseClient, restaurantId: string, today: string): Promise<VouchersToday | null> {
  const real = () => supabase.from('vouchers').select(VOUCHER_COLUMNS).eq('restaurant_id', restaurantId).eq('is_practice', false)
  const [paid, newest] = await Promise.all([real().eq('paid_on', today), real().order('created_at', { ascending: false }).limit(3)])
  if (paid.error || newest.error) {
    console.error('[getVouchersToday]', paid.error ?? newest.error)
    return null
  }
  return { sold: voucherFigures(paid.data as Voucher[], today).soldToday, newest: newest.data as Voucher[] }
}

/** Vouchers staff are making, the last changed first. */
export async function getDrafts(supabase: SupabaseClient, restaurantId: string, offer: VoucherOffer, today: string): Promise<SavedDraft[]> {
  const { data, error } = await supabase.from('voucher_drafts').select('id, draft, updated_at').eq('restaurant_id', restaurantId).order('updated_at', { ascending: false })
  if (error) console.error('[getDrafts]', error)
  return (data ?? []).map(({ id, draft, updated_at }) => ({ id, draft: readDraft(draft, offer, today), updated_at }))
}

export const VOUCHER_CHANGED = 'This is not possible any more; someone has changed the voucher. Reload the page to see it.'

/** What went wrong, for staff; the real error goes to the log. */
export function voucherErrorMessage(error: PostgrestError): string {
  if (error.message === 'voucher_is_fixed') return 'This voucher is paid, so what was bought can’t change any more.'
  if (error.message === 'voucher_first_number_missing') return 'First set your first voucher number in Settings › Gift vouchers.'
  if (error.message === 'voucher_no_number_yet') return 'A gift takes the number of your last voucher, and there is none yet. Issue a paid voucher first.'
  if (error.message === 'voucher_no_letter_left') return 'There are already 26 gifts (A to Z) for your last voucher number. The next gift is possible after the next paid voucher.'
  if (error.message === 'voucher_paid_before_start') return 'The payment day is before you started with this app, so it can’t get a number here.'
  if (error.message === 'voucher_paid_in_future') return 'The payment day can’t be in the future.'
  if (error.message === 'voucher_status_not_allowed') return VOUCHER_CHANGED
  console.error('[vouchers]', error)
  return 'Not saved. Please try again.'
}
