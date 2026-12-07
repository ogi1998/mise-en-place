import type { SupabaseClient } from '@supabase/supabase-js'
import { HOLDS_PLACE } from '@/lib/bookings'
import { STAFF_BOOKING_COLUMNS } from '@/services/manager/bookings/types'
import type { FloorPlanTable, FloorPlanBooking } from './types'

export async function getFloorPlanTables(
  supabase: SupabaseClient,
  restaurantId: string,
  areaId: string
): Promise<FloorPlanTable[]> {
  const { data } = await supabase
    .from('tables')
    .select('id, name, nickname, shape, min_seats, seats, max_seats, sort_order, floor_plan_x, floor_plan_y, floor_plan_rotation')
    .eq('restaurant_id', restaurantId)
    .eq('service_area_id', areaId)
    .eq('is_active', true)
    .order('sort_order')

  return (data ?? []) as FloorPlanTable[]
}

export async function getFloorPlanBookings(
  supabase: SupabaseClient,
  restaurantId: string,
  date: string
): Promise<FloorPlanBooking[]> {
  const { data, error } = await supabase
    .from('bookings')
    .select(STAFF_BOOKING_COLUMNS)
    .eq('restaurant_id', restaurantId)
    .eq('booking_date', date)
    .in('status', HOLDS_PLACE)

  if (error) console.error('[getFloorPlanBookings]', error)
  return (data ?? []) as unknown as FloorPlanBooking[]
}

export async function updateTablePosition(
  supabase: SupabaseClient,
  tableId: string,
  x: number,
  y: number,
  rotation: number
): Promise<void> {
  await supabase
    .from('tables')
    .update({ floor_plan_x: x, floor_plan_y: y, floor_plan_rotation: rotation })
    .eq('id', tableId)
}

export async function clearTablePosition(
  supabase: SupabaseClient,
  tableId: string
): Promise<void> {
  await supabase
    .from('tables')
    .update({ floor_plan_x: null, floor_plan_y: null, floor_plan_rotation: null })
    .eq('id', tableId)
}
