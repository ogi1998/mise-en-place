'use client'

import Link from 'next/link'
import { useRequests } from '@/components/manager/requests/Requests'
import { cn } from '@/components/ui/cn'

/** Bookings of one day, or every open request. */
export default function BookingsViews({ view }: { view: 'days' | 'requests' }) {
  const { requests } = useRequests()
  const views = [
    { key: 'days', href: '/bookings', label: 'By day' },
    { key: 'requests', href: '/bookings?view=requests', label: `Requests${requests.length ? ` (${requests.length})` : ''}` },
  ]

  return (
    <nav aria-label="Views" className="flex shrink-0 gap-0.5 px-4 pt-3 pb-2 md:px-6">
      {views.map(({ key, href, label }) => (
        <Link
          key={key}
          href={href}
          aria-current={key === view ? 'page' : undefined}
          className={cn('flex h-9 items-center rounded-field px-3 text-ui whitespace-nowrap focus-visible:outline-2 focus-visible:outline-accent', key === view ? 'bg-selected font-medium text-ink' : 'text-muted hover:bg-hover')}
        >
          {label}
        </Link>
      ))}
    </nav>
  )
}
