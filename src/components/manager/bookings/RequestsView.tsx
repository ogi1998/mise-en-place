'use client'

import Link from 'next/link'
import { Mail, Phone } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import AnswerButtons from '@/components/manager/requests/AnswerButtons'
import { useRequests } from '@/components/manager/requests/Requests'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import { useBookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { bookingArea } from '@/lib/bookings'
import { dateOf } from '@/lib/dates'
import { openPath } from '@/lib/open-link'
import { plural } from '@/lib/plural'
import { startsText, waitingText } from '@/lib/requests'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageMoney, packageName } from '@/services/manager/bookings/package'

/** Every unanswered online request from today on, with what staff need to decide. New ones appear by themselves. */
export default function RequestsView() {
  const display = useDisplay()
  const { requests, now } = useRequests()
  const { act, dialog } = useBookingChanges(() => {})
  const today = dateOf(new Date(now))

  return (
    <div className="max-w-4xl p-4 md:p-6">
      {requests.length === 0 && <p className="py-12 text-center text-ui text-muted">No open requests. New ones appear here by themselves.</p>}
      <ul className="space-y-2.5">
        {requests.map((request) => {
          const isToday = request.booking_date === today
          const { email, phone } = request.guests ?? {}
          const area = bookingArea({ ...request, service_areas: null })
          return (
            <li key={request.id} className={cn('flex flex-wrap items-start justify-between gap-x-5 gap-y-3 rounded-card border bg-panel p-4', isToday ? 'border-wait-edge' : 'border-line-strong')}>
              <div className="min-w-0 flex-[1_1_300px]">
                <p className="flex flex-wrap items-center gap-2 text-title font-semibold text-ink tabular-nums">
                  {display.date(request.start_time, { weekday: 'short' })}, {display.time(request.start_time)}
                  {isToday && <Chip tone="risk">Today, {startsText(request.start_time, now)}</Chip>}
                </p>
                <p className="mt-1 text-ui text-ink">
                  <Link href={openPath('/bookings', request.id, now, request.booking_date)} className="font-medium underline underline-offset-2">{bookingGuestName(request)}</Link>
                  <span className="text-muted"> · {[plural(request.party_size, 'guest'), area, request.booking_number].filter(Boolean).join(' · ')}</span>
                </p>
                {packageName(request) && <p className="mt-1 text-ui break-words text-ink">Package: <span className="font-medium">{packageName(request)}</span>, {packageMoney(request, (value) => display.date(value))}</p>}
                {!!request.allergens?.length && <p className="mt-1 text-ui text-risk">Allergies: {request.allergens.join(', ')}</p>}
                {request.notes && <p className="mt-1 text-ui break-words whitespace-pre-line text-muted">{request.notes}</p>}
                <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-label text-muted">
                  {phone && <a href={`tel:${phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1 hover:text-ink"><Phone size={12} aria-hidden /> {phone}</a>}
                  {email && <a href={`mailto:${email}`} className="inline-flex min-w-0 items-center gap-1 break-all hover:text-ink"><Mail size={12} className="shrink-0" aria-hidden /> {email}</a>}
                </p>
              </div>
              <div className="flex flex-col items-start gap-2 sm:items-end">
                <AnswerButtons request={request} act={act} />
                <p className="text-label text-muted">{waitingText(request.created_at, now)}</p>
              </div>
            </li>
          )
        })}
      </ul>
      {dialog}
    </div>
  )
}
