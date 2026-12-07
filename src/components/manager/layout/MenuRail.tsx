import Link from 'next/link'
import { PanelLeft } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import type { NavSection } from '@/config/navigation'
import { KIND_PAGES, type SearchKind } from '@/services/manager/search/types'
import AccountMenu from './AccountMenu'
import NavIcon from './NavIcon'
import { railItemClass } from './rail-item-class'
import Search from './Search'

type Props = {
  navigation: NavSection[]
  activeKey: string | undefined
  expanded: boolean
  onToggleExpanded: () => void
}

/** Main menu: a vertical rail on desktop, a row of icons at the top on phones. Search comes first. */
export default function MenuRail({ navigation, activeKey, expanded, onToggleExpanded }: Props) {
  const labelClass = cn('hidden truncate', expanded && 'md:inline')
  const toggleLabel = expanded ? 'Collapse menu' : 'Expand menu'
  const pages = navigation.flatMap((section) => section.pages.map((page) => page.href))
  const searchKinds = (Object.keys(KIND_PAGES) as SearchKind[]).filter((kind) => pages.includes(KIND_PAGES[kind]))

  return (
    <nav
      aria-label="Main menu"
      className={cn(
        'flex shrink-0 items-center gap-1 overflow-x-auto px-3 pt-2 md:flex-col md:overflow-visible md:pt-1.5 md:pb-3.5',
        expanded ? 'md:w-rail-open md:items-stretch md:px-2.5' : 'md:w-rail md:px-0',
      )}
    >
      <Search expanded={expanded} labelClass={labelClass} kinds={searchKinds} />
      {navigation.map((section) => {
        const active = section.key === activeKey
        return (
          <Link
            key={section.key}
            href={section.pages[0].href}
            aria-label={section.label}
            aria-current={active ? 'page' : undefined}
            title={section.label}
            className={railItemClass(expanded, active)}
          >
            <NavIcon name={section.icon} />
            <span className={labelClass}>{section.label}</span>
          </Link>
        )
      })}
      <div className="flex-1" />
      <AccountMenu expanded={expanded} labelClass={labelClass} />
      <button
        type="button"
        aria-label={toggleLabel}
        aria-expanded={expanded}
        title={toggleLabel}
        onClick={onToggleExpanded}
        className={cn(railItemClass(expanded), 'max-md:hidden')}
      >
        <PanelLeft size={20} className="shrink-0" aria-hidden />
        <span className={labelClass}>{toggleLabel}</span>
      </button>
    </nav>
  )
}
