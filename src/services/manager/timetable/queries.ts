import type { SupabaseClient } from '@supabase/supabase-js';
import type { TimetableArea, TimetableTable, TimetableBooking } from './types';
import { HOLDS_PLACE } from '@/lib/bookings';
import { getRooms } from '@/services/areas';
import { STAFF_BOOKING_COLUMNS } from '@/services/manager/bookings/types';

/** The open rooms; all of them when everything is closed, so bookings always have a place on the screen. */
export async function getTimetableAreas(supabase: SupabaseClient, restaurantId: string): Promise<TimetableArea[]> {
	const rooms = (await getRooms(supabase, restaurantId)) ?? [];
	const open = rooms.filter((room) => room.is_active);
	return open.length ? open : rooms;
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

