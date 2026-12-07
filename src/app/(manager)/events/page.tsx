import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getEvents } from '@/services/manager/events/queries'
import { getServiceAreas } from '@/services/manager/settings/service-areas/queries'
import EventsShell from '@/components/manager/events/EventsShell'

export default async function EventsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('events')
  const { openId, key } = await readOpenLink(searchParams)
  const [events, areas] = await Promise.all([
    getEvents(supabase, restaurantId),
    getServiceAreas(supabase, restaurantId),
  ])

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <EventsShell key={key} openId={openId} initialEvents={events} restaurantId={restaurantId} areas={areas} />
    </div>
  )
}
