'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { Meter } from '@/components/manager/ui/Tile'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import SidePanel from '@/components/ui/SidePanel'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import { getSignups, signupLabel, type Signup } from '@/services/manager/events/signups'
import type { EventStatus } from '@/services/manager/events/status'
import type { EventWithTotals } from '@/services/manager/events/types'
import EventStatusChip from './EventStatusChip'
import { useDeadline } from './form/WhenStep'
import { KINDS, packageDays, priceLabel } from './labels'
import { send } from './send'

type Props = {
  /** null = closed */
  event: EventWithTotals | null
  status: EventStatus | null
  onClose: () => void
}

/** Details of one event beside the list. Changing signups (mark paid, check in, add a guest) comes with #55. */
export default function EventPanel({ event, status, onClose }: Props) {
  return (
    <SidePanel open={!!event} onClose={onClose} title={event?.name ?? ''}>
      {event && status && <Details key={event.id} event={event} status={status} />}
    </SidePanel>
  )
}

function Details({ event, status }: { event: EventWithTotals; status: EventStatus }) {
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

  async function change(path: string, method: string, body: object | undefined, done: string) {
    setBusy(true)
    setMessage(null)
    const result = await send(`/${event.id}${path}`, method, body)
    setAskingToCancel(false)
    setBusy(false)
    if (result.error !== undefined) return setMessage({ text: result.error, isError: true })
    setMessage({ text: done, isError: false })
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
      <p role={message?.isError ? 'alert' : 'status'} className={message ? `text-ui ${message.isError ? 'text-risk' : 'text-ok'}` : 'hidden'}>{message?.text}</p>

      {/* Cancelling changes the signups too, so they are loaded again. */}
      {!isPackage && <Signups key={event.status} event={event} />}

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
        {signedUp > 0 && <p className="mt-2">Everyone who signed up or is waiting is cancelled too ({plural(signedUp, 'place')}). The app doesn’t email them yet, so please tell them yourself.</p>}
        {event.paid_cents > 0 && <p className="mt-2">{formatMoney(event.paid_cents / 100, 'en')} has already been paid. Refund it by bank transfer; the app doesn’t.</p>}
      </ConfirmDialog>
    </div>
  )
}

function Signups({ event }: { event: EventWithTotals }) {
  const [signups, setSignups] = useState<Signup[] | null | 'loading'>('loading')

  useEffect(() => {
    let current = true
    getSignups(supabase, event.id).then((found) => { if (current) setSignups(found) })
    return () => { current = false }
  }, [event.id])

  if (signups === 'loading') return <p role="status" className="border-t border-line pt-4 text-ui text-muted">Loading signups…</p>
  if (!signups) return <p role="alert" className="border-t border-line pt-4 text-ui text-risk">The signups could not be loaded. Please reload the page.</p>

  const active = signups.filter(({ state }) => state === 'held' || state === 'confirmed')
  const waiting = signups.filter(({ state }) => state === 'waiting')
  const cancelled = signups.filter(({ state }) => state === 'cancelled')
  const isFree = event.price_mode === 'free'

  return (
    <>
      {event.status !== 'cancelled' && <SignupList title="Signed up" signups={active} isFree={isFree} empty="Nobody yet." />}
      {waiting.length > 0 && <SignupList title="Waiting list" signups={waiting} isFree={isFree} />}
      {(cancelled.length > 0 || event.status === 'cancelled') && <SignupList title="Cancelled" signups={cancelled} isFree={isFree} empty="Nobody had signed up." />}
    </>
  )
}

function SignupList({ title, signups, isFree, empty }: { title: string; signups: Signup[]; isFree: boolean; empty?: string }) {
  return (
    <section aria-label={title} className="border-t border-line pt-4">
      <h3 className="text-ui font-semibold text-ink">{title} {signups.length > 0 && <span className="font-normal text-quiet tabular-nums">{signups.length}</span>}</h3>
      {signups.length === 0 && <p className="mt-1 text-ui text-muted">{empty}</p>}
      <ul className="mt-1">
        {signups.map((signup) => {
          const { label, tone } = signupLabel(signup, isFree)
          return (
            <li key={signup.id} className="flex min-h-12 items-center gap-3 border-b border-line py-1.5 last:border-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ui font-medium text-ink">{signup.name}</span>
                <span className="block text-label text-muted tabular-nums">
                  {[plural(signup.places, 'place'), signup.amount_cents > 0 && formatMoney(signup.amount_cents / 100, 'en'), signup.reference].filter(Boolean).join(' · ')}
                </span>
              </span>
              <Chip tone={tone}>{label}</Chip>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
