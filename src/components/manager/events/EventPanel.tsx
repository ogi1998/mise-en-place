'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Meter } from '@/components/manager/ui/Tile'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import SidePanel from '@/components/ui/SidePanel'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import type { EventStatus } from '@/services/manager/events/status'
import type { EventWithTotals } from '@/services/manager/events/types'
import EventStatusChip from './EventStatusChip'
import { useDeadline } from './form/WhenStep'
import { KINDS, packageDays, priceLabel } from './labels'
import { send } from './send'
import Signups from './Signups'

type Props = {
  /** null = closed */
  event: EventWithTotals | null
  status: EventStatus | null
  now: Date
  slug: string
  onClose: () => void
}

/** Details of one event beside the list: the event itself here, its guests in Signups. */
export default function EventPanel({ event, status, now, slug, onClose }: Props) {
  return (
    <SidePanel open={!!event} onClose={onClose} title={event?.name ?? ''}>
      {event && status && <Details key={event.id} event={event} status={status} now={now} slug={slug} />}
    </SidePanel>
  )
}

function Details({ event, status, now, slug }: { event: EventWithTotals; status: EventStatus; now: Date; slug: string }) {
  const router = useRouter()
  const display = useDisplay()
  const deadline = useDeadline(event)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)
  const [askingToCancel, setAskingToCancel] = useState(false)

  const isPackage = event.kind === 'package'
  const noun = isPackage ? 'package' : 'event'
  const isOver = status === 'past' || status === 'cancelled'
  const signedUp = event.taken + event.waiting
  // What guests can open; packages belong to table booking (#59).
  const publicPath = event.status === 'published' && event.is_public && !isPackage && !isOver ? `/r/${slug}/events/${event.id}` : null

  async function copyPublicLink() {
    const link = `${window.location.origin}${publicPath}`
    const copied = await navigator.clipboard.writeText(link).then(() => true, () => false)
    setMessage({ text: copied ? 'Public link copied.' : `Copy it yourself: ${link}`, isError: false })
  }

  async function change(path: string, method: string, body: object | undefined, done: string) {
    setBusy(true)
    setMessage(null)
    const result = await send(`/${event.id}${path}`, method, body)
    setAskingToCancel(false)
    setBusy(false)
    if (result.error !== undefined) return setMessage({ text: result.error, isError: true })
    setMessage({
      text: [
        done,
        result.emails ? `${plural(result.emails, 'guest')} will get an email.` : '',
        result.unreachable?.length ? `No email address, so please tell them yourself: ${result.unreachable.join(', ')}.` : '',
      ].filter(Boolean).join(' '),
      isError: false,
    })
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-1.5">
          <Chip tone={KINDS[event.kind].tone}>{KINDS[event.kind].label}</Chip>
          <EventStatusChip status={status} />
          {!event.is_public && <Chip>Private</Chip>}
        </div>
        <p className="text-ui text-ink">
          {isPackage
            ? packageDays(event, display)
            : [event.date ? display.date(event.date, { weekday: 'long' }) : 'No date yet', event.time_start && event.time_end && `${display.time(event.time_start)}–${display.time(event.time_end)}`].filter(Boolean).join(' · ')}
        </p>
        <p className="text-ui text-muted">{priceLabel(event)}</p>
        {isPackage && !isOver && <p className="text-ui text-muted">Guests add it to a table booking, at least {plural(event.closes_hours, 'hour')} before. They can only do that when your bank details in Settings › General are complete.</p>}
        {!isPackage && !isOver && deadline && <p className="text-ui text-muted">Sign-ups until {deadline}</p>}
      </div>

      {!isPackage && (
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-heading font-semibold text-ink tabular-nums">
              {event.taken} <span className="text-ui font-normal text-muted">{event.capacity !== null ? `of ${plural(event.capacity, 'place')} taken` : 'places taken · no limit'}</span>
            </p>
            <p className="text-label text-muted tabular-nums">
              {[event.capacity !== null && `${Math.max(0, event.capacity - event.taken)} left`, `${event.waiting} waiting`].filter(Boolean).join(' · ')}
            </p>
          </div>
          {event.capacity !== null && <Meter value={event.taken} max={event.capacity} />}
          {event.signups_closed && !isOver && <p className="text-label text-muted">You closed sign-ups. {event.waiting_list ? 'Guests can only join the waiting list.' : 'Guests can’t sign up.'}</p>}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" onClick={() => router.push(`/events/${event.id}`)}>{isOver ? 'Open' : 'Edit'}</Button>
        <Button size="lg" onClick={() => router.push(`/events/new?copy=${event.id}`)}>Duplicate</Button>
        {publicPath && (
          <>
            <Button size="lg" onClick={() => window.open(publicPath, '_blank', 'noopener')}>Preview</Button>
            <Button size="lg" onClick={copyPublicLink}>Copy public link</Button>
          </>
        )}
        {!isPackage && !isOver && (
          <Button
            size="lg"
            className="col-span-2"
            disabled={busy}
            onClick={() => change('', 'PATCH', { signups_closed: !event.signups_closed }, event.signups_closed ? 'Sign-ups are open again, as long as places are free and the deadline has not passed.' : 'Booked as full.')}
          >
            {event.signups_closed ? 'Reopen sign-ups' : 'Close sign-ups (book as full)'}
          </Button>
        )}
      </div>
      <p role={message?.isError ? 'alert' : 'status'} className={message ? `text-ui break-words ${message.isError ? 'text-risk' : 'text-ok'}` : 'hidden'}>{message?.text}</p>

      {/* Cancelling changes the signups too, so they are loaded again. */}
      {!isPackage && <Signups key={event.status} event={event} now={now} onChanged={() => router.refresh()} />}

      {event.notes && (
        <section aria-label="Notes" className="border-t border-line pt-4">
          <h3 className="text-ui font-semibold text-ink">Notes</h3>
          <p className="mt-1 text-ui break-words whitespace-pre-wrap text-muted">{event.notes}</p>
        </section>
      )}

      {!isOver && (
        <div className="border-t border-line pt-4">
          <Button variant="danger" size="lg" disabled={busy} onClick={() => setAskingToCancel(true)}>Cancel this {noun}</Button>
        </div>
      )}

      <ConfirmDialog
        open={askingToCancel}
        onClose={() => setAskingToCancel(false)}
        onConfirm={() => change('/cancel', 'POST', undefined, `The ${noun} is cancelled.`)}
        title={`Cancel ${event.name}?`}
        confirmLabel={`Cancel ${noun}`}
        cancelLabel={`Keep ${noun}`}
        danger
        busy={busy}
      >
        <p>It can’t be undone.</p>
        {isPackage && <p className="mt-2">Guests can’t add it any more. Bookings that already have it stay as they are.</p>}
        {signedUp > 0 && <p className="mt-2">Everyone who signed up or is waiting is cancelled too ({plural(signedUp, 'place')}). They get an email, if we have their address.</p>}
        {event.paid_cents > 0 && <p className="mt-2">{formatMoney(event.paid_cents / 100, 'en')} has already been paid. Refund it by bank transfer; the app doesn’t.</p>}
      </ConfirmDialog>
    </div>
  )
}
