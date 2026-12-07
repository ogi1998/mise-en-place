import { notFound } from 'next/navigation'
import { z } from 'zod'
import EventForm from '@/components/manager/events/form/EventForm'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { eventFormValues } from '@/services/manager/events/form'
import { getEvent, getEventDays } from '@/services/manager/events/queries'
import { eventStatus, isEventLocked } from '@/services/manager/events/status'

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, restaurantId } = await requireModule('events')
  if (!z.guid().safeParse(id).success) notFound()

  const [event, marks] = await Promise.all([getEvent(supabase, restaurantId, id), getEventDays(supabase, restaurantId, id)])
  if (!event) notFound()
  const now = new Date()

  return (
    <EventForm
      key={id}
      initial={eventFormValues(event)}
      saved={{
        id,
        updatedAt: event.updated_at,
        status: eventStatus(event, now),
        isDraft: event.status === 'draft',
        isLocked: isEventLocked(event, now),
        taken: event.taken,
        waiting: event.waiting,
        picture: event.pictures[0] ?? event.cover_image,
      }}
      today={today()}
      marks={marks}
    />
  )
}
