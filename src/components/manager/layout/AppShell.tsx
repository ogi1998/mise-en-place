'use client'

import { Suspense, useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import RequestPopup from '@/components/manager/requests/RequestPopup'
import { RequestsProvider } from '@/components/manager/requests/Requests'
import { cn } from '@/components/ui/cn'
import { ToastProvider } from '@/components/ui/Toast'
import { isActivePath, isLightOnlyPath, type NavSection } from '@/config/navigation'
import type { Preferences } from '@/lib/ui-preferences'
import type { BookingRequest } from '@/services/manager/bookings/types'
import { HeaderSlotContext } from './HeaderActions'
import MenuRail from './MenuRail'
import PageHeader from './PageHeader'
import { PreferencesProvider, usePreferences } from './Preferences'

type Props = {
  navigation: NavSection[]
  preferences: Preferences
  restaurantId: string
  /** Open booking requests; null = no bookings module */
  requests: BookingRequest[] | null
  openedAt: number
  children: ReactNode
}

export default function AppShell({ preferences, restaurantId, requests, openedAt, ...frame }: Props) {
  return (
    <PreferencesProvider initial={preferences}>
      <RequestsProvider restaurantId={restaurantId} initial={requests} openedAt={openedAt}><Frame {...frame} /></RequestsProvider>
    </PreferencesProvider>
  )
}

/** Staff app frame: the menu and the page header stay in place, only the page panel scrolls. */
function Frame({ navigation, children }: Pick<Props, 'navigation' | 'children'>) {
  const pathname = usePathname()
  const { preferences, setPreference, theme } = usePreferences()
  const expanded = preferences.menu === 'open'
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)

  const section = navigation.find((s) => s.pages.some((page) => isActivePath(pathname, page.href)))

  return (
    <div className={cn('flex h-dvh flex-col overflow-hidden text-ink [background:var(--app-bg)] md:flex-row', `theme-${theme}`)}>
      <ToastProvider>
        <HeaderSlotContext.Provider value={headerSlot}>
          <MenuRail navigation={navigation} activeKey={section?.key} expanded={expanded} onToggleExpanded={() => setPreference('menu', expanded ? 'closed' : 'open')} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <PageHeader section={section} pathname={pathname} theme={theme} onToggleTheme={() => setPreference('theme', theme === 'dark' ? 'light' : 'dark')} slotRef={setHeaderSlot} />
            <main
              className={cn(
                'min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line p-4 md:rounded-tl-card md:border-l md:p-6',
                isLightOnlyPath(pathname) ? 'theme-light bg-[#faf9f6] text-ink' : '[background:var(--frame-panel)]',
              )}
            >
              {children}
            </main>
          </div>
        </HeaderSlotContext.Provider>
        <Suspense><RequestPopup /></Suspense>
      </ToastProvider>
    </div>
  )
}
