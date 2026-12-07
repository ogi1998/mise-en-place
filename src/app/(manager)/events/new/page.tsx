import { notFound } from 'next/navigation'
import { z } from 'zod'
import EventForm from '@/components/manager/events/form/EventForm'
import NewEvent from '@/components/manager/events/form/NewEvent'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { copiedEvent, eventFormValues } from '@/services/manager/events/form'
import { getEvent, getEventDays } from '@/services/manager/events/queries'

type Props = { searchParams: Promise<{ copy?: string | string[] }> }

/** A new event, or with ?copy=<id> a copy of another one that isn't saved yet (Duplicate). */
export default async function NewEventPage({ searchParams }: Props) {
  const { copy } = await searchParams
  const { supabase, restaurantId } = await requireModule('events')
  const marks = await getEventDays(supabase, restaurantId)
  if (copy === undefined) return <NewEvent key="new" today={today()} marks={marks} />

  const id = z.guid().safeParse(copy)
  const original = id.success ? await getEvent(supabase, restaurantId, id.data) : null
  if (!original) notFound()
  return <EventForm key={original.id} initial={copiedEvent(eventFormValues(original))} saved={null} copyOf={{ id: original.id, pictures: original.pictures }} today={today()} marks={marks} />
}
