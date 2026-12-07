import type { ReactNode } from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import type { Restaurant } from '@/types/database'
import LanguagePicker from '@/components/guest/LanguagePicker'
import IconButton from '@/components/ui/IconButton'
import { GUEST_HOME_TEXTS } from '@/lib/i18n/guest-home'
import type { Language } from '@/lib/i18n/languages'
import type { Theme } from '@/lib/ui-preferences'

export type GuestRestaurant = Pick<Restaurant, 'name' | 'phone' | 'email' | 'address' | 'postal_code' | 'city'>

type Props = {
  restaurant: GuestRestaurant
  language: Language
  /** Languages the restaurant has switched on; the flag switch shows when there is more than one. */
  languages: Language[]
  onLanguageChange: (language: Language) => void
  /** The new guest boards are dark; the old flows have fixed light colours until #66 and #70 rebuild them. */
  theme?: Theme
  /** Shows the light/dark switch; new guest pages pass useGuestTheme(). */
  onThemeChange?: (theme: Theme) => void
  children: ReactNode
}

/** Frame of every guest page: restaurant name, language switch, content, restaurant contact. */
export default function GuestShell({ restaurant, language, languages, onLanguageChange, theme = 'light', onThemeChange, children }: Props) {
  const town = [restaurant.postal_code, restaurant.city].filter(Boolean).join(' ')
  const place = [restaurant.address, town].filter(Boolean).join(', ')

  return (
    <div lang={language} className={cn('guest flex min-h-dvh flex-col font-sans text-base text-ink [background:var(--app-bg)]', `theme-${theme}`)}>
      <header className="mx-auto flex min-h-16 w-full max-w-[1200px] items-center justify-between gap-3 px-4 md:px-10">
        <p className="truncate font-display text-title font-semibold tracking-widest uppercase">{restaurant.name}</p>
        <div className="flex shrink-0 items-center gap-1">
          {onThemeChange && (
            <IconButton label={theme === 'dark' ? GUEST_HOME_TEXTS[language].to_light : GUEST_HOME_TEXTS[language].to_dark} onClick={() => onThemeChange(theme === 'dark' ? 'light' : 'dark')} className="size-11">
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </IconButton>
          )}
          <LanguagePicker language={language} languages={languages} onChange={onLanguageChange} />
        </div>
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
