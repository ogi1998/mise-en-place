'use client'

import { PublicPageBlock } from '@/components/manager/ui/PublicPage'
import Toggle from '@/components/ui/Toggle'
import { useInstantSettings } from '@/hooks/manager/settings/useInstantSettings'
import { enabledLanguages, type Language } from '@/lib/i18n/languages'
import type { RestaurantSettings } from '@/services/manager/settings/general/types'
import { SettingRow, SettingsPanel } from './SettingsParts'

const OPTIONAL_LANGUAGES: { code: Language; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'it', label: 'Italian' },
  { code: 'de', label: 'German' },
]

export default function GuestPagesSettings({ restaurantId, slug, initial }: { restaurantId: string; slug: string; initial: RestaurantSettings }) {
  const { values, change } = useInstantSettings(restaurantId, initial)
  const languages = enabledLanguages(values.available_languages)

  function toggle(code: Language, on: boolean) {
    change({ available_languages: enabledLanguages(on ? [...languages, code] : languages.filter((language) => language !== code)) })
  }

  return (
    <SettingsPanel title="Guest pages" description="Your public page, online table booking, and the languages of guest pages and emails. Saved at once.">
      <PublicPageBlock slug={slug} />
      <SettingRow label="Table booking online" hint="Off: guests can’t ask for a table on your pages and are told to call. Staff can still add bookings.">
        <Toggle label="Table booking online" checked={values.table_booking_enabled} onChange={(table_booking_enabled) => change({ table_booking_enabled })} />
      </SettingRow>
      <div>
        <h2 className="text-title font-semibold text-ink">Languages</h2>
        <SettingRow label="Slovenian" hint="Always on. Pages start in Slovenian unless the link or the guest's last choice says otherwise.">
          <Toggle label="Slovenian" checked disabled onChange={() => {}} />
        </SettingRow>
        {OPTIONAL_LANGUAGES.map(({ code, label }) => (
          <SettingRow key={code} label={label}>
            <Toggle label={label} checked={languages.includes(code)} onChange={(on) => toggle(code, on)} />
          </SettingRow>
        ))}
      </div>
    </SettingsPanel>
  )
}
