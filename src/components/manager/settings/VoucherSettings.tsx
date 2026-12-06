'use client'

import Toggle from '@/components/ui/Toggle'
import { useInstantSettings } from '@/hooks/manager/settings/useInstantSettings'
import type { RestaurantSettings } from '@/services/manager/settings/general/types'
import { SettingRow, SettingsPanel } from './SettingsParts'

/** Prices, wording and numbers come with #69. */
export default function VoucherSettings({ restaurantId, initial }: { restaurantId: string; initial: RestaurantSettings }) {
  const { values, change } = useInstantSettings(restaurantId, initial)

  return (
    <SettingsPanel title="Gift vouchers" description="Saved at once.">
      <SettingRow label="Sell vouchers online" hint="Guests can order gift vouchers on your voucher page.">
        <Toggle label="Sell vouchers online" checked={values.vouchers_enabled ?? false} onChange={(on) => change({ vouchers_enabled: on })} />
      </SettingRow>
    </SettingsPanel>
  )
}
