import type { SupabaseClient } from '@supabase/supabase-js';
import type { TimetableArea, TimetableTable, TimetableBooking, DaySchedule } from './types';
import { FALLBACK_SCHEDULE, CLOSED_SCHEDULE } from './types';
import { HOLDS_PLACE } from '@/lib/bookings';
import { dayOfWeek } from '@/lib/dates';
import { STAFF_BOOKING_COLUMNS } from '@/services/manager/bookings/types';

export async function getTimetableAreas(supabase: SupabaseClient, restaurantId: string): Promise<TimetableArea[]> {
	const { data } = await supabase
		.from('service_areas')
		.select('id, name')
		.eq('restaurant_id', restaurantId)
		.eq('is_active', true)
		.order('sort_order');

	return (data ?? []) as TimetableArea[];
}

export async function getTimetableTables(
	supabase: SupabaseClient,
	restaurantId: string,
	areaId: string
): Promise<TimetableTable[]> {
	const { data } = await supabase
		.from('tables')
		.select('id, name, nickname, min_seats, seats, max_seats, sort_order')
		.eq('restaurant_id', restaurantId)
		.eq('service_area_id', areaId)
		.eq('is_active', true)
		.order('sort_order');

	return (data ?? []) as TimetableTable[];
}

export async function getTimetableBookings(
	supabase: SupabaseClient,
	restaurantId: string,
	date: string
): Promise<TimetableBooking[]> {
	const { data, error } = await supabase
		.from('bookings')
		.select(`${STAFF_BOOKING_COLUMNS}, guest_id, service_area_id`)
		.eq('restaurant_id', restaurantId)
		.eq('booking_date', date)
		.in('status', HOLDS_PLACE)
		.order('start_time');

	if (error) console.error('[getTimetableBookings]', error);
	return (data ?? []) as unknown as TimetableBooking[];
}

export async function getDaySchedule(
	supabase: SupabaseClient,
	restaurantId: string,
	areaId: string,
	date: string
): Promise<DaySchedule> {
	// Check special days first (restaurant-wide, no service_area_id)
	const { data: specialDay } = await supabase
		.from('special_days')
		.select('type, name, open_time, close_time, pause_from, pause_to')
		.eq('restaurant_id', restaurantId)
		.eq('date', date)
		.is('service_area_id', null)
		.maybeSingle()

	if (specialDay) {
		if (specialDay.type === 'closed') return { ...CLOSED_SCHEDULE, special_day_label: specialDay.name }
		if (specialDay.type === 'modified') {
			return {
				open_time: specialDay.open_time ?? FALLBACK_SCHEDULE.open_time,
				close_time: specialDay.close_time ?? FALLBACK_SCHEDULE.close_time,
				pause_from: specialDay.pause_from ?? null,
				pause_to: specialDay.pause_to ?? null,
				special_day_label: specialDay.name,
			}
		}
		// type === 'open' — fall through to weekly schedule
	}

	const { data } = await supabase
		.from('weekly_schedules')
		.select('open_time, close_time, pause_from, pause_to')
		.eq('restaurant_id', restaurantId)
		.eq('service_area_id', areaId)
		.eq('day_of_week', dayOfWeek(date))
		.eq('is_open', true)
		.maybeSingle();

	if (!data) return CLOSED_SCHEDULE

	return data as DaySchedule
}
