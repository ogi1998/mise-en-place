import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/supabase'
import { SETTINGS_COLUMNS, type RestaurantSettings } from './types'

export async function getSettings(supabase: SupabaseClient<Database>, restaurantId: string): Promise<RestaurantSettings | null> {
  const { data, error } = await supabase.from('restaurants').select(SETTINGS_COLUMNS).eq('id', restaurantId).single()
  if (error) console.error('[getSettings]', error)
  return data
}

export async function updateSettings(
  supabase: SupabaseClient<Database>,
  restaurantId: string,
  changes: Partial<RestaurantSettings>,
): Promise<{ error: string | null }> {
  // .single() makes it an error when no row was changed, e.g. after the login ran out.
  const { error } = await supabase.from('restaurants').update(changes).eq('id', restaurantId).select('id').single()
  if (!error) return { error: null }
  console.error('[updateSettings]', error)
  return { error: 'Not saved. Please try again.' }
}
