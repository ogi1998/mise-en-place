'use client'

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

export default function GuestPagesSettings({ restaurantId, initial }: { restaurantId: string; initial: RestaurantSettings }) {
  const { values, change } = useInstantSettings(restaurantId, initial)
  const languages = enabledLanguages(values.available_languages)

  function toggle(code: Language, on: boolean) {
    change({ available_languages: enabledLanguages(on ? [...languages, code] : languages.filter((language) => language !== code)) })
  }

  return (
    <SettingsPanel title="Guest pages" description="Languages of the booking page, the voucher page and emails to guests. Saved at once.">
      <div>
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
