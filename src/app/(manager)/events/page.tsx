import EventsShell from '@/components/manager/events/EventsShell'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getEvents } from '@/services/manager/events/queries'
import { getServiceAreas } from '@/services/manager/settings/service-areas/queries'

export default async function EventsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('events')
  const { openId, key } = await readOpenLink(searchParams)
  const [events, areas] = await Promise.all([
    getEvents(supabase, restaurantId),
    getServiceAreas(supabase, restaurantId),
  ])
  if (!events) return <p role="alert" className="p-6 text-ui text-risk">Events could not be loaded. Please reload the page.</p>

  return <EventsShell key={key} openId={openId} events={events} restaurantId={restaurantId} areas={areas} initialNow={new Date().toISOString()} />
}
