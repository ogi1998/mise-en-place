import { notFound } from 'next/navigation'
import { z } from 'zod'
import EventForm from '@/components/manager/events/form/EventForm'
import { today } from '@/lib/dates'
import { requireModule } from '@/lib/require-module'
import { getGuestLimits } from '@/services/bookings/guest-limit'
import { eventFormValues } from '@/services/manager/events/form'
import { getEvent, getEventDays } from '@/services/manager/events/queries'
import { eventStatus, isEventLocked } from '@/services/manager/events/status'

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { supabase, restaurantId } = await requireModule('events')
  if (!z.guid().safeParse(id).success) notFound()

  const [event, marks, limits] = await Promise.all([getEvent(supabase, restaurantId, id), getEventDays(supabase, restaurantId, id), getGuestLimits(supabase, restaurantId, today())])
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
        pictures: event.pictures,
      }}
      today={today()}
      marks={marks}
      // Without them the form still works; the database checks the limit anyway.
      limits={limits ?? { standard: 60, days: {} }}
    />
  )
}
