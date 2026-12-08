import type { SupabaseClient } from '@supabase/supabase-js'
import type { AreaSettings, Room } from '@/lib/areas'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

/** All rooms, open or not; null when they couldn't be loaded. */
export async function getRooms(supabase: Client, restaurantId: string): Promise<Room[] | null> {
  const { data, error } = await supabase.from('service_areas').select('id, name, is_indoor, is_active').eq('restaurant_id', restaurantId).order('sort_order')
  if (error) console.error('[getRooms]', error)
  return data
}

export async function getAreaSettings(supabase: Client, restaurantId: string): Promise<AreaSettings | null> {
  const { data, error } = await supabase.from('restaurants').select('guests_choose_area, terrace_from, terrace_to').eq('id', restaurantId).eq('is_active', true).maybeSingle()
  if (error) console.error('[getAreaSettings]', error)
  return data
}

/** Saves rooms and settings together, for the signed-in manager's restaurant. Returns a message when nothing was saved. */
export async function saveAreas(supabase: Client, openRooms: string[], settings: AreaSettings): Promise<string | null> {
  const { error } = await supabase.rpc('save_service_areas', {
    open_rooms: openRooms, guests_choose: settings.guests_choose_area, season_from: settings.terrace_from, season_to: settings.terrace_to,
  })
  if (error) console.error('[saveAreas]', error)
  return error ? 'Not saved. Please try again.' : null
}
