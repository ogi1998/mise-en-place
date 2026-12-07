import GuestsShell from '@/components/manager/guests/GuestsShell'
import { isFieldEnabled } from '@/lib/modules'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getGuests } from '@/services/manager/guests/queries'

export default async function GuestsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('guests')
  const [{ openId, key }, guests] = await Promise.all([readOpenLink(searchParams), getGuests(supabase)])
  if (!guests) return <p role="alert" className="text-ui text-risk">Guests could not be loaded. Please reload the page.</p>

  return <GuestsShell key={key} openId={openId} guests={guests} showLoyalty={isFieldEnabled({ id: restaurantId }, 'loyalty_and_spend')} />
}
