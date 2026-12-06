import { requireModule } from '@/lib/require-module';
import { getFloorPlanTables, getFloorPlanBookings } from '@/services/manager/floor-plan/queries';
import { getTimetableAreas } from '@/services/manager/timetable/queries';
import FloorPlanShell from '@/components/manager/floor-plan/FloorPlanShell';
import { today } from '@/lib/dates';

export default async function FloorPlanPage() {
  const { supabase, restaurantId } = await requireModule('floor_plan');

  const todayDate = today();

  const areas = await getTimetableAreas(supabase, restaurantId);
  const firstAreaId = areas[0]?.id ?? null;

  const [tables, bookings] = firstAreaId
    ? await Promise.all([
        getFloorPlanTables(supabase, restaurantId, firstAreaId),
        getFloorPlanBookings(supabase, restaurantId, todayDate)
      ])
    : [[], []];

  return (
    <FloorPlanShell
      restaurantId={restaurantId}
      initialAreas={areas}
      initialTables={tables}
      initialBookings={bookings}
      initialAreaId={firstAreaId}
    />
  );
}