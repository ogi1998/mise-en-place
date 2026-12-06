import SettingsNavLink from '@/components/manager/settings/SettingsNavLink'
import { getSettingsNavigation } from '@/config/navigation'
import { requireRestaurant } from '@/lib/require-restaurant'

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const { restaurantId } = await requireRestaurant()

  return (
    <div className="flex h-full min-h-0 flex-col md:flex-row">
      <nav aria-label="Settings" className="flex shrink-0 gap-0.5 overflow-x-auto border-line pb-3 md:w-56 md:flex-col md:border-r md:pr-3 md:pb-0">
        {getSettingsNavigation({ id: restaurantId }).map((page) => (
          <SettingsNavLink key={page.href} page={page} />
        ))}
      </nav>
      <div className="min-w-0 flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  )
}
