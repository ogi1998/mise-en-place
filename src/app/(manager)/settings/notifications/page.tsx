import NotificationSettings from '@/components/manager/settings/NotificationSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { isModuleEnabled } from '@/lib/modules'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getSettings } from '@/services/manager/settings/general/queries'

export default async function NotificationsPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const settings = await getSettings(supabase, restaurantId)
  if (!settings) return <SettingsLoadError />
  return <NotificationSettings restaurantId={restaurantId} initial={settings} modules={(['vouchers', 'events'] as const).filter((module) => isModuleEnabled({ id: restaurantId }, module))} />
}
