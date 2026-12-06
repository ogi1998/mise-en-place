import GeneralSettings from '@/components/manager/settings/GeneralSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getSettings } from '@/services/manager/settings/general/queries'

export default async function GeneralPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const settings = await getSettings(supabase, restaurantId)
  // Never show an empty form here: saving it would wipe the real details.
  if (!settings) return <SettingsLoadError />
  return <GeneralSettings restaurantId={restaurantId} initial={settings} />
}
