'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import NavIcon from '@/components/manager/layout/NavIcon'
import { cn } from '@/components/ui/cn'
import { isActivePath, type NavLink } from '@/config/navigation'

export default function SettingsNavLink({ page }: { page: NavLink }) {
  const active = isActivePath(usePathname(), page.href)

  return (
    <Link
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
}
