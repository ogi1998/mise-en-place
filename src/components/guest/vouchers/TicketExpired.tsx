'use client'

import GuestShell, { type GuestRestaurant } from '@/components/guest/GuestShell'
import { CallUs } from '@/components/guest/table/TablePage'
import { useGuestLanguage } from '@/hooks/guest/useGuestLanguage'
import { useGuestTheme } from '@/hooks/guest/useGuestTheme'
import type { Language } from '@/lib/i18n/languages'
import { TABLE_TEXTS } from '@/lib/i18n/table-booking'
import { VOUCHER_PAGE_TEXTS } from '@/lib/i18n/voucher-page'
import type { Theme } from '@/lib/ui-preferences'

type Props = { restaurant: GuestRestaurant; languages: Language[]; initialLanguage: Language; initialTheme: Theme }

/** The private link of a voucher that ended long ago. The contact details are in the footer too. */
export default function TicketExpired({ restaurant, languages, initialLanguage, initialTheme }: Props) {
  const [language, changeLanguage] = useGuestLanguage(initialLanguage)
  const [theme, changeTheme] = useGuestTheme(initialTheme)
  return (
    <GuestShell restaurant={restaurant} language={language} languages={languages} onLanguageChange={changeLanguage} theme={theme} onThemeChange={changeTheme}>
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3 pt-10 text-center">
        <h1 className="font-display text-[32px] leading-tight font-semibold text-balance">{VOUCHER_PAGE_TEXTS[language].link_expired}</h1>
        <div className="text-muted"><CallUs phone={restaurant.phone} label={TABLE_TEXTS[language].call} /></div>
      </div>
    </GuestShell>
  )
}
