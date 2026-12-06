import type { RestaurantSettings } from '@/services/manager/settings/general/types'
import BusinessForm from './general/BusinessForm'
import DisplaySection from './general/DisplaySection'
import { SettingsPanel } from './SettingsParts'

export default function GeneralSettings({ restaurantId, initial }: { restaurantId: string; initial: RestaurantSettings }) {
  return (
    <SettingsPanel title="General" description="How the app looks on this device, and your business details.">
      <DisplaySection />
      <BusinessForm restaurantId={restaurantId} initial={initial} />
    </SettingsPanel>
  )
}
