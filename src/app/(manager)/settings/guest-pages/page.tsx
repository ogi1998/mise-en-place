import GuestPagesSettings from '@/components/manager/settings/GuestPagesSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getSettings } from '@/services/manager/settings/general/queries'

export default async function GuestPagesPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const settings = await getSettings(supabase, restaurantId)
  if (!settings) return <SettingsLoadError />
  return <GuestPagesSettings restaurantId={restaurantId} initial={settings} />
}
