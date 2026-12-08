import AreaSettings from '@/components/manager/settings/AreaSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { requireModule } from '@/lib/require-module'
import { getAreaSettings, getRooms } from '@/services/areas'

export default async function ServiceAreasPage() {
  const { supabase, restaurantId } = await requireModule('service_areas')
  const [rooms, settings] = await Promise.all([getRooms(supabase, restaurantId), getAreaSettings(supabase, restaurantId)])
  if (!rooms || !settings) return <SettingsLoadError />
  return <AreaSettings rooms={rooms} settings={settings} />
}
