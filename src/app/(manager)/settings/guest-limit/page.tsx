import GuestLimitSettings from '@/components/manager/settings/GuestLimitSettings'
import SettingsLoadError from '@/components/manager/settings/SettingsLoadError'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getGuestLimits } from '@/services/bookings/guest-limit'

export default async function GuestLimitPage() {
  const { supabase, restaurantId } = await requireModule('guest_limit')
  const date = today()
  // From the 1st: the calendar also shows the past days of this month.
  const limits = await getGuestLimits(supabase, restaurantId, `${date.slice(0, 7)}-01`)
  if (!limits) return <SettingsLoadError />
  return <GuestLimitSettings restaurantId={restaurantId} today={date} initial={limits} />
}
