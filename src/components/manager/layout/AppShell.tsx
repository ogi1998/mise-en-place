'use client'

import { useState, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { cn } from '@/components/ui/cn'
import { ToastProvider } from '@/components/ui/Toast'
import { isActivePath, isLightOnlyPath, type NavSection } from '@/config/navigation'
import { MENU_COOKIE, savePreference, THEME_COOKIE, type Theme } from '@/lib/ui-preferences'
import { HeaderSlotContext } from './HeaderActions'
import MenuRail from './MenuRail'
import PageHeader from './PageHeader'

type Props = {
  navigation: NavSection[]
  initialTheme: Theme
  initialExpanded: boolean
  children: ReactNode
}

/** Staff app frame: the menu and the page header stay in place, only the page panel scrolls. */
export default function AppShell({ navigation, initialTheme, initialExpanded, children }: Props) {
  const pathname = usePathname()
  const [theme, setTheme] = useState(initialTheme)
  const [expanded, setExpanded] = useState(initialExpanded)
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null)

  const section = navigation.find((s) => s.pages.some((page) => isActivePath(pathname, page.href)))

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    savePreference(THEME_COOKIE, next)
  }

  function toggleExpanded() {
    setExpanded(!expanded)
    savePreference(MENU_COOKIE, expanded ? 'closed' : 'open')
  }

  return (
    <div className={cn('flex h-dvh flex-col overflow-hidden text-ink [background:var(--app-bg)] md:flex-row', `theme-${theme}`)}>
      <ToastProvider>
        <HeaderSlotContext.Provider value={headerSlot}>
          <MenuRail navigation={navigation} activeKey={section?.key} expanded={expanded} onToggleExpanded={toggleExpanded} />
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <PageHeader section={section} pathname={pathname} theme={theme} onToggleTheme={toggleTheme} slotRef={setHeaderSlot} />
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
      </ToastProvider>
    </div>
  )
}
