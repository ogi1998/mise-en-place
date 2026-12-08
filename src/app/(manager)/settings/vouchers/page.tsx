import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import VoucherSettings from '@/components/manager/settings/VoucherSettings'
import { today } from '@/lib/dates'
import { getPayee } from '@/lib/payments/bank-transfer'
import { requireModule } from '@/lib/require-module'
import { getSettings } from '@/services/manager/settings/general/queries'
import { getVoucherNumbers, getVoucherSettings } from '@/services/vouchers/settings'

export default async function VoucherSettingsPage() {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const [restaurant, settings, numbers] = await Promise.all([getSettings(supabase, restaurantId), getVoucherSettings(restaurantId), getVoucherNumbers(restaurantId)])
  if (!restaurant || !settings || !numbers) return <SettingsLoadError />
  return (
    <VoucherSettings
      initial={{ ...settings, enabled: restaurant.vouchers_enabled ?? false, first_number: numbers.first_number }}
      initialNumbers={numbers}
      canPay={!!getPayee(restaurant)}
      year={today().slice(0, 4)}
    />
  )
}
