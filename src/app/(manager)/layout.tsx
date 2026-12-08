import { cookies } from 'next/headers'
import AppShell from '@/components/manager/layout/AppShell'
import { getNavigation } from '@/config/navigation'
import { isModuleEnabled } from '@/lib/modules'
import { requireRestaurant } from '@/lib/require-restaurant'
import { readPreferences } from '@/lib/ui-preferences'
import AuthProvider from '@/providers/AuthProvider'
import { getOpenRequests } from '@/services/manager/bookings/queries'

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { supabase, restaurantId } = await requireRestaurant()
  const [cookieStore, requests] = await Promise.all([
    cookies(),
    isModuleEnabled({ id: restaurantId }, 'bookings') ? getOpenRequests(supabase, restaurantId) : null,
  ])

  return (
    <AuthProvider>
      <AppShell
        navigation={getNavigation({ id: restaurantId })}
        preferences={readPreferences((name) => cookieStore.get(name)?.value)}
        restaurantId={restaurantId}
        // When loading failed the app tries again by itself.
        requests={isModuleEnabled({ id: restaurantId }, 'bookings') ? requests ?? [] : null}
        openedAt={new Date().getTime()}
      >
        {children}
      </AppShell>
    </AuthProvider>
  )
}
