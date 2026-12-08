import type { SupabaseClient } from '@supabase/supabase-js';
import type { ServiceArea } from './types';

/** For the hidden Tables page; everything else uses getRooms() in services/areas. */
export async function getServiceAreas(supabase: SupabaseClient, restaurantId: string): Promise<ServiceArea[]> {
	const { data } = await supabase
		.from('service_areas')
		.select('*')
		.eq('restaurant_id', restaurantId)
		.order('sort_order', { ascending: true });

	return (data ?? []) as ServiceArea[];
}

