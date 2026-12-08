import { notFound } from 'next/navigation'
import { z } from 'zod'
import EventForm from '@/components/manager/events/form/EventForm'
import NewEvent from '@/components/manager/events/form/NewEvent'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getGuestLimits } from '@/services/bookings/guest-limit'
import { copiedEvent, eventFormValues } from '@/services/manager/events/form'
import { getEvent, getEventDays } from '@/services/manager/events/queries'

type Props = { searchParams: Promise<{ copy?: string | string[] }> }

/** A new event, or with ?copy=<id> a copy of another one that isn't saved yet (Duplicate). */
export default async function NewEventPage({ searchParams }: Props) {
  const { copy } = await searchParams
  const { supabase, restaurantId } = await requireModule('events')
  const [marks, saved] = await Promise.all([getEventDays(supabase, restaurantId), getGuestLimits(supabase, restaurantId, today())])
  // Without them the form still works; the database checks the limit anyway.
  const limits = saved ?? { standard: 60, days: {} }
  if (copy === undefined) return <NewEvent key="new" today={today()} marks={marks} limits={limits} />

  const id = z.guid().safeParse(copy)
  const original = id.success ? await getEvent(supabase, restaurantId, id.data) : null
  if (!original) notFound()
  return <EventForm key={original.id} initial={copiedEvent(eventFormValues(original))} saved={null} copyOf={{ id: original.id, pictures: original.pictures }} today={today()} marks={marks} limits={limits} />
}
