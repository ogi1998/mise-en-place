import { redirect } from 'next/navigation'
import EventsShell from '@/components/manager/events/EventsShell'
import { readOpenLink, type OpenLinkParams } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { getEvents } from '@/services/manager/events/queries'

export default async function EventsPage({ searchParams }: { searchParams: OpenLinkParams }) {
  const { supabase, restaurantId } = await requireModule('events')
  // Links from search and Home. The details panel (#54) will open here instead.
  const { openId } = await readOpenLink(searchParams)
  if (openId) redirect(`/events/${openId}`)

  const events = await getEvents(supabase, restaurantId)
  if (!events) return <p role="alert" className="p-6 text-ui text-risk">Events could not be loaded. Please reload the page.</p>
  return <EventsShell events={events} initialNow={new Date().toISOString()} />
}
