import GuestPagesSettings from '@/components/manager/settings/GuestPagesSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getSettings } from '@/services/manager/settings/general/queries'

export default async function GuestPagesPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const [settings, { data: restaurant }] = await Promise.all([
    getSettings(supabase, restaurantId),
    supabase.from('restaurants').select('slug').eq('id', restaurantId).single(),
  ])
  if (!settings || !restaurant) return <SettingsLoadError />
  return <GuestPagesSettings restaurantId={restaurantId} slug={restaurant.slug} initial={settings} />
}
