import SettingsMenu from '@/components/manager/settings/SettingsMenu'
import { getSettingsNavigation } from '@/config/navigation'
import { requireRestaurant } from '@/lib/require-restaurant'

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { restaurantId } = await requireRestaurant()

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <SettingsMenu groups={getSettingsNavigation({ id: restaurantId })} />
      <div className="min-w-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
