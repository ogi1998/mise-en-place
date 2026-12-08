import OpeningHoursSettings from '@/components/manager/settings/OpeningHoursSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getOpeningHours } from '@/services/opening-hours'

export default async function OpeningHoursPage() {
  const { supabase, restaurantId } = await requireModule('opening_hours')
  const opening = await getOpeningHours(supabase, restaurantId, today())
  if (!opening) return <SettingsLoadError />
  return <OpeningHoursSettings restaurantId={restaurantId} today={today()} initial={opening} />
}
