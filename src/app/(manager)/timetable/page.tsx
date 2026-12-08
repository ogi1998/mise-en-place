import { requireModule } from '@/lib/require-module';
import {
  getTimetableAreas,
  getTimetableBookings,
  getTimetableTables
} from '@/services/manager/timetable/queries';
import { getEventsForDate } from '@/services/manager/events/queries';
import { getEventGuests, getGuestLimit } from '@/services/bookings/guest-limit';
import TimetableShell from '@/components/manager/timetable/TimetableShell';
import { getDayHours } from '@/services/opening-hours';
import { today } from '@/lib/dates';
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link';

export default async function TimetablePage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('timetable');
  const { openId, date, key } = await readOpenLink(searchParams);
  const initialDate = date ?? today();

  const areas = await getTimetableAreas(supabase, restaurantId);
  const [bookings, initialEvents, initialLimit, initialHours, initialEventGuests] = await Promise.all([
    areas.length ? getTimetableBookings(supabase, restaurantId, initialDate) : Promise.resolve([]),
    getEventsForDate(supabase, restaurantId, initialDate),
    getGuestLimit(supabase, restaurantId, initialDate),
    getDayHours(supabase, restaurantId, initialDate),
    getEventGuests(supabase, restaurantId, initialDate),
  ]);

  const initialAreaData = await Promise.all(
    areas.map(async area => ({ area, tables: await getTimetableTables(supabase, restaurantId, area.id) }))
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
      initialHours={initialHours}
      initialEventGuests={initialEventGuests}
    />
  );
}