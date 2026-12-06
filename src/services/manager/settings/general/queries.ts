import type { SupabaseClient } from '@supabase/supabase-js'
import type { GeneralSettings } from './types'

export async function getGeneralSettings(
  supabase: SupabaseClient,
  restaurantId: string
): Promise<{ data: GeneralSettings | null; error: string | null }> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('time_format, week_start, hide_closed_days, available_languages, default_language, timezone, currency, vouchers_enabled, business_name, address, postal_code, city, email, phone, vat_id, bank_name, bank_iban, upn_purpose_code')
    .eq('id', restaurantId)
    .single()

  if (error) return { data: null, error: error.message }
  return { data: data as unknown as GeneralSettings, error: null }
}

export async function updateGeneralSettings(
  supabase: SupabaseClient,
  restaurantId: string,
  payload: Partial<GeneralSettings>
): Promise<{ error: string | null }> {
  const { error } = await supabase
    .from('restaurants')
    .update(payload)
    .eq('id', restaurantId)

  if (error) {
    console.error('[updateGeneralSettings]', error)
    return { error: 'Settings could not be saved. Please try again.' }
  }
  return { error: null }
}
