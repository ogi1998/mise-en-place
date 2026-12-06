import { cookies } from 'next/headers'
import AppShell from '@/components/manager/layout/AppShell'
import { getNavigation } from '@/config/navigation'
import { requireRestaurant } from '@/lib/require-restaurant'
import { MENU_COOKIE, parseTheme, THEME_COOKIE } from '@/lib/ui-preferences'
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
        initialTheme={parseTheme(cookieStore.get(THEME_COOKIE)?.value)}
        initialExpanded={cookieStore.get(MENU_COOKIE)?.value === 'open'}
      >
        {children}
      </AppShell>
    </AuthProvider>
  )
}
