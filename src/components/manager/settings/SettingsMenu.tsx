'use client'

import { Fragment } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import NavIcon from '@/components/manager/layout/NavIcon'
import { cn } from '@/components/ui/cn'
import { isActivePath, type SettingsGroup } from '@/config/navigation'

/** All settings in groups; one row without the group names on phones. */
export default function SettingsMenu({ groups }: { groups: SettingsGroup[] }) {
  const pathname = usePathname()

  return (
    <nav aria-label="Settings" className="flex shrink-0 gap-0.5 overflow-x-auto border-line pb-3 md:w-56 md:flex-col md:border-r md:pr-3 md:pb-0">
      {groups.map((group, index) => (
        <Fragment key={group.label}>
          {/* The first group needs no name: it is General itself. */}
          {index > 0 && <p className="px-2.5 pt-4 pb-1 text-label text-quiet max-md:hidden">{group.label}</p>}
          {group.pages.map((page) => {
            const active = isActivePath(pathname, page.href)
            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-10 shrink-0 items-center gap-2.5 rounded-field px-2.5 text-ui whitespace-nowrap transition-colors',
                  'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                  active ? 'bg-selected font-medium text-ink' : 'text-muted hover:bg-hover',
                )}
              >
                <NavIcon name={page.icon} size={16} />
                {page.label}
              </Link>
            )
          })}
        </Fragment>
      ))}
    </nav>
  )
}
