import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import VoucherSettings from '@/components/manager/settings/VoucherSettings'
import { requireModule } from '@/lib/require-module'
import { getSettings } from '@/services/manager/settings/general/queries'

export default async function VoucherSettingsPage() {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const settings = await getSettings(supabase, restaurantId)
  if (!settings) return <SettingsLoadError />
  return <VoucherSettings restaurantId={restaurantId} initial={settings} />
}
