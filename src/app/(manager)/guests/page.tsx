import { requireModule } from '@/lib/require-module'
import { getGuests } from '@/services/manager/guests/queries'
import GuestsShell from '@/components/manager/guests/GuestsShell'

export default async function GuestsPage() {
  const { supabase, restaurantId } = await requireModule('guests')
  const guests = await getGuests(supabase, restaurantId)

  return <GuestsShell initialGuests={guests} restaurantId={restaurantId} />
}
