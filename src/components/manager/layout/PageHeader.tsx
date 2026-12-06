import Link from 'next/link'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { isActivePath, type NavSection } from '@/config/navigation'
import type { Theme } from '@/lib/ui-preferences'
import NavIcon from './NavIcon'

type Props = {
  section: NavSection | undefined
  pathname: string
  theme: Theme
  onToggleTheme: () => void
  slotRef: (element: HTMLElement | null) => void
}

export default function PageHeader({ section, pathname, theme, onToggleTheme, slotRef }: Props) {
  const pages = section?.pages ?? []
  const tabs = section?.settings ? [...pages, section.settings] : pages

  return (
    <header className="flex h-header shrink-0 items-center gap-2 px-3 md:px-4">
      {tabs.length > 1 ? (
        <nav aria-label={`${section?.label} sections`} className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto">
          {tabs.map((page) => {
            const active = isActivePath(pathname, page.href)
            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex h-9 shrink-0 items-center gap-2 rounded-field px-3 text-ui font-medium whitespace-nowrap transition-colors',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                  active ? 'bg-selected text-ink' : 'text-muted hover:bg-hover',
                )}
              >
                <NavIcon name={page.icon} size={18} />
                {page.label}
              </Link>
            )
          })}
        </nav>
      ) : (
        <p className="min-w-0 flex-1 truncate px-2 text-ui font-medium">{pages[0]?.label}</p>
      )}
      <div ref={slotRef} className="flex shrink-0 items-center gap-2 empty:hidden" />
      <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={onToggleTheme}>
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </IconButton>
    </header>
  )
}
