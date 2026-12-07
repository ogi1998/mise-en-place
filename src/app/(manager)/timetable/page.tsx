import { requireModule } from '@/lib/require-module';
import {
  getTimetableAreas,
  getTimetableBookings,
  getDaySchedule,
  getTimetableTables
} from '@/services/manager/timetable/queries';
import { getEventsForDate } from '@/services/manager/events/queries';
import { getGuestLimit } from '@/services/bookings/guest-limit';
import TimetableShell from '@/components/manager/timetable/TimetableShell';
import { FALLBACK_SCHEDULE } from '@/services/manager/timetable/types';
import { today } from '@/lib/dates';
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link';

export default async function TimetablePage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('timetable');
  const { openId, date, key } = await readOpenLink(searchParams);
  const initialDate = date ?? today();

  const areas = await getTimetableAreas(supabase, restaurantId);
  const [bookings, initialEvents, initialLimit] = await Promise.all([
    areas.length ? getTimetableBookings(supabase, restaurantId, initialDate) : Promise.resolve([]),
    getEventsForDate(supabase, restaurantId, initialDate),
    getGuestLimit(supabase, restaurantId, initialDate),
  ]);

  const initialAreaData = await Promise.all(
    areas.map(async area => {
      const [tables, schedule] = await Promise.all([
        getTimetableTables(supabase, restaurantId, area.id),
        getDaySchedule(supabase, restaurantId, area.id, initialDate),
      ]);
      return {
        area,
        tables,
        schedule: schedule ?? FALLBACK_SCHEDULE,
      };
    })
  );

  return (
    <TimetableShell
      key={key}
      openId={openId}
      restaurantId={restaurantId}
      initialDate={initialDate}
      initialAreas={areas}
      initialAreaData={initialAreaData}
      initialBookings={bookings}
      initialEvents={initialEvents}
      initialLimit={initialLimit}
    />
  );
}