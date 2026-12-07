import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getGuests } from '@/services/manager/guests/queries'
import GuestsShell from '@/components/manager/guests/GuestsShell'

export default async function GuestsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('guests')
  const { openId, key } = await readOpenLink(searchParams)
  const guests = await getGuests(supabase, restaurantId)

  return <GuestsShell key={key} openId={openId} initialGuests={guests} restaurantId={restaurantId} />
}
