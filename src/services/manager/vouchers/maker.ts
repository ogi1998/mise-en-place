import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { today } from '@/lib/dates'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import type { Database } from '@/types/supabase'
import { getVoucherNumbers, getVoucherSettings } from '@/services/vouchers/settings'
import { staffOffer } from './draft'

/** What the page to make a voucher needs to know about the restaurant. Never with guessed prices. */
export async function getMakerProps(supabase: SupabaseClient<Database>, restaurantId: string) {
  const [{ data: restaurant }, settings, numbers] = await Promise.all([
    supabase.from('restaurants').select(`email, ${BUSINESS_COLUMNS}` as const).eq('id', restaurantId).single(),
    getVoucherSettings(restaurantId),
    getVoucherNumbers(restaurantId),
  ])
  if (!restaurant || !settings || !numbers) throw new Error('The voucher settings could not be loaded')
  return { offer: staffOffer(settings), today: today(), nextNumber: numbers.next, isPractice: settings.practice, hasBankDetails: !!getPayee(restaurant), hasOwnerEmail: !!restaurant.email }
}
