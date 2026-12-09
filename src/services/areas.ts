import type { SupabaseClient } from '@supabase/supabase-js'
import { ROOM_COLUMNS, type AreaSettings, type Room } from '@/lib/areas'
import type { Database } from '@/types/supabase'

type Client = SupabaseClient<Database>

/** All rooms, open or not; null when they couldn't be loaded. */
export async function getRooms(supabase: Client, restaurantId: string): Promise<Room[] | null> {
  const { data, error } = await supabase.from('service_areas').select(ROOM_COLUMNS).eq('restaurant_id', restaurantId).order('sort_order')
  if (error) console.error('[getRooms]', error)
  return data
}

export async function getAreaSettings(supabase: Client, restaurantId: string): Promise<AreaSettings | null> {
  const { data, error } = await supabase.from('restaurants').select('guests_choose_area, terrace_from, terrace_to').eq('id', restaurantId).eq('is_active', true).maybeSingle()
  if (error) console.error('[getAreaSettings]', error)
  return data
}

/** Saves rooms, their codes and the settings together, for the signed-in manager's restaurant. Returns a message when nothing was saved. */
export async function saveAreas(supabase: Client, rooms: Room[], settings: AreaSettings): Promise<string | null> {
  const { error } = await supabase.rpc('save_service_areas', {
    rooms: rooms.map(({ id, name, is_active, code_prefix, first_number, table_count }) => ({ id, name: name.trim(), is_active, code_prefix, first_number, table_count })),
    guests_choose: settings.guests_choose_area, season_from: settings.terrace_from, season_to: settings.terrace_to,
  })
  if (error) console.error('[saveAreas]', error)
  if (error?.message.includes('table_codes_overlap')) return 'Not saved: two rooms have the same table code.'
  return error ? 'Not saved. Please try again.' : null
}
