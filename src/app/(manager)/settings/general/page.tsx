import GeneralShell from '@/components/manager/settings/GeneralShell'
import { requireRestaurant } from '@/lib/require-restaurant'
import { getGeneralSettings } from '@/services/manager/settings/general/queries'

export default async function GeneralPage() {
  const { supabase, restaurantId } = await requireRestaurant()
  const { data: settings, error } = await getGeneralSettings(supabase, restaurantId)

  // Never show an empty form here: saving it would wipe the real details.
  if (!settings) {
    console.error('[settings/general]', error)
    return <p className="p-6 text-ui text-risk">Settings could not be loaded. Please reload the page.</p>
  }

  return <GeneralShell restaurantId={restaurantId} initialSettings={settings} />
}
