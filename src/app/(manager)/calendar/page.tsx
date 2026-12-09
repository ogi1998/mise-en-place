import CalendarShell from '@/components/manager/calendar/CalendarShell'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getRooms } from '@/services/areas'
import { isView } from '@/services/manager/calendar/period'
import { getPeriod } from '@/services/manager/calendar/queries'
import { getDay } from '@/services/manager/timetable/queries'

type Props = { searchParams: Promise<{ view?: string; date?: string }> }

/** The Calendar (#78): `?view=month|2w|week&date=YYYY-MM-DD`, the day picked. */
export default async function CalendarPage({ searchParams }: Props) {
  const { supabase, restaurantId } = await requireModule('calendar')
  const params = await searchParams
  const view = isView(params.view) ? params.view : 'month'
  const date = params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) && !Number.isNaN(Date.parse(params.date)) ? params.date : today()

  const [rooms, period, day] = await Promise.all([getRooms(supabase, restaurantId), getPeriod(supabase, restaurantId, view, date), getDay(supabase, restaurantId, date)])

  return <CalendarShell key={`${view}${date}`} restaurantId={restaurantId} rooms={rooms ?? []} initialPeriod={period} initialDay={day} initialNow={new Date().toISOString()} />
}
