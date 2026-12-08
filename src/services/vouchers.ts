import 'server-only'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { VOUCHER_DEFAULTS, VOUCHER_SETTINGS_COLUMNS, type VoucherSettings } from '@/lib/voucher-settings'

/** The restaurant's voucher settings, the defaults when nothing was saved; null when they couldn't be loaded. The caller checks who asks. */
export async function getVoucherSettings(restaurantId: string): Promise<VoucherSettings | null> {
  const { data, error } = await createAdminSupabaseClient().from('voucher_settings').select(VOUCHER_SETTINGS_COLUMNS).eq('restaurant_id', restaurantId).maybeSingle()
  if (error) {
    console.error('[getVoucherSettings]', error)
    return null
  }
  return { ...VOUCHER_DEFAULTS, ...(data as unknown as VoucherSettings | null) }
}

export type VoucherNumbers = {
  /** 'DM-2026-36'; null until the first number is set, and nothing can be issued before. */
  next: string | null
  first_number: number | null
  /** Only until the first voucher is issued. */
  can_change: boolean
}

export async function getVoucherNumbers(restaurantId: string): Promise<VoucherNumbers | null> {
  const { data, error } = await createAdminSupabaseClient().rpc('voucher_numbers', { p_restaurant_id: restaurantId })
  if (error) console.error('[getVoucherNumbers]', error)
  return data as VoucherNumbers | null
}
