import { requireModule } from '@/lib/require-module';
import { getServiceAreas } from '@/services/manager/settings/service-areas/queries';
import ServiceAreasShell from '@/components/manager/settings/ServiceAreasShell';

export default async function ServiceAreasPage() {
	const { supabase, restaurantId } = await requireModule('service_areas');
	const areas = await getServiceAreas(supabase, restaurantId);
	return <ServiceAreasShell initialAreas={areas} restaurantId={restaurantId} />;
}
