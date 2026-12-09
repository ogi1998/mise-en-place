import TimetableShell from '@/components/manager/timetable/TimetableShell'
import { today } from '@/lib/dates'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getRooms } from '@/services/areas'
import { getDay } from '@/services/manager/timetable/queries'

export default async function TimetablePage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('timetable')
  const { openId, date, key } = await readOpenLink(searchParams)
  // "New reservation" on Home or in a guest's profile (#76).
  const startsNew = (await searchParams).new === '1'
  const [rooms, day] = await Promise.all([getRooms(supabase, restaurantId), getDay(supabase, restaurantId, date ?? today())])

  return <TimetableShell key={`${key}${startsNew}`} restaurantId={restaurantId} initial={day} rooms={rooms ?? []} openId={openId} startsNew={startsNew} initialNow={new Date().toISOString()} />
}
