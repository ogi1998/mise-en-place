import EventsShell from '@/components/manager/events/EventsShell'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getEvents } from '@/services/manager/events/queries'

export default async function EventsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('events')
  const { openId, key } = await readOpenLink(searchParams)
  const [events, { data: restaurant }] = await Promise.all([
    getEvents(supabase, restaurantId),
    supabase.from('restaurants').select('slug').eq('id', restaurantId).single(),
  ])
  if (!events || !restaurant) return <p role="alert" className="p-6 text-ui text-risk">Events could not be loaded. Please reload the page.</p>
  return <EventsShell key={key} openId={openId} events={events} slug={restaurant.slug} initialNow={new Date().toISOString()} />
}
