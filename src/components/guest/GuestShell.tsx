import type { ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import type { Restaurant } from '@/types/database'
import type { Theme } from '@/lib/ui-preferences'

export type GuestRestaurant = Pick<Restaurant, 'name' | 'phone' | 'email' | 'address' | 'postal_code' | 'city'>

type Props = {
  restaurant: GuestRestaurant
  /** Flag switch, top right. */
  language?: ReactNode
  /** The new guest boards are dark; the old flows have fixed light colours until #66 and #70 rebuild them. */
  theme?: Theme
  children: ReactNode
}

/** Frame of every guest page: restaurant name, language switch, content, restaurant contact. */
export default function GuestShell({ restaurant, language, theme = 'light', children }: Props) {
  const town = [restaurant.postal_code, restaurant.city].filter(Boolean).join(' ')
  const place = [restaurant.address, town].filter(Boolean).join(', ')

  return (
    <div className={cn('guest flex min-h-dvh flex-col font-sans text-base text-ink [background:var(--app-bg)]', `theme-${theme}`)}>
      <header className="mx-auto flex min-h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:px-10">
        <p className="truncate font-display text-title font-semibold tracking-widest uppercase">{restaurant.name}</p>
        {language}
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col px-4 py-6 md:px-10">{children}</main>
      <footer className="mx-auto flex w-full max-w-[1200px] flex-wrap justify-center gap-x-5 gap-y-1 px-4 py-6 text-ui text-muted md:px-10">
        <span>{restaurant.name}</span>
        {place && <span>{place}</span>}
        {restaurant.phone && <a href={`tel:${restaurant.phone.replace(/[^\d+]/g, '')}`} className="hover:text-ink">{restaurant.phone}</a>}
        {restaurant.email && <a href={`mailto:${restaurant.email}`} className="hover:text-ink">{restaurant.email}</a>}
      </footer>
    </div>
  )
}
