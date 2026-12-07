import NewEvent from '@/components/manager/events/form/NewEvent'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getEventDays } from '@/services/manager/events/queries'

export default async function NewEventPage() {
  const { supabase, restaurantId } = await requireModule('events')
  return <NewEvent today={today()} marks={await getEventDays(supabase, restaurantId)} />
}
