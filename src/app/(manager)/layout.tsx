import { cookies } from 'next/headers'
import AppShell from '@/components/manager/layout/AppShell'
import { getNavigation } from '@/config/navigation'
import { requireRestaurant } from '@/lib/require-restaurant'
import { readPreferences } from '@/lib/ui-preferences'
import AuthProvider from '@/providers/AuthProvider'

export default async function ManagerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { restaurantId } = await requireRestaurant()
  const cookieStore = await cookies()

  return (
    <AuthProvider>
      <AppShell
        navigation={getNavigation({ id: restaurantId })}
        preferences={readPreferences((name) => cookieStore.get(name)?.value)}
      >
        {children}
      </AppShell>
    </AuthProvider>
  )
}
