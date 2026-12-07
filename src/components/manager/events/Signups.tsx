'use client'

import { useEffect, useState } from 'react'
import { ChevronDown, UserPlus } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { formatMoney } from '@/lib/i18n/languages'
import { plural } from '@/lib/plural'
import { supabase } from '@/lib/supabase'
import type { SignupAction } from '@/schemas/manager/signups'
import { canAddGuest, getSignups, holdUntil, signupActions, signupLabel, type Signup } from '@/services/manager/events/signups'
import { signupPath } from '@/services/guest/events/signup-view'
import type { EventWithTotals } from '@/services/manager/events/types'
import AddGuest from './AddGuest'
import { send } from './send'

type Props = {
  event: EventWithTotals
  now: Date
  /** After a change, so the numbers of the event are loaded again. */
  onChanged: () => void
}

type Question = { action: SignupAction; signup: Signup }

export default function Signups({ event, now, onChanged }: Props) {
  const [signups, setSignups] = useState<Signup[] | null | 'loading'>('loading')
  const [version, setVersion] = useState(0)
  const [adding, setAdding] = useState(false)
  const [question, setQuestion] = useState<Question | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null)

  useEffect(() => {
    let current = true
    getSignups(supabase, event.id).then((found) => { if (current) setSignups(found) })
    return () => { current = false }
  }, [event.id, version])

  if (signups === 'loading') return <p role="status" className="border-t border-line pt-4 text-ui text-muted">Loading signups…</p>
  if (!signups) return <p role="alert" className="border-t border-line pt-4 text-ui text-risk">The signups could not be loaded. Please reload the page.</p>

  const waiting = signups.filter(({ state }) => state === 'waiting')
  const groups = [
    { title: 'Signed up', items: signups.filter(({ state }) => state === 'held' || state === 'confirmed'), empty: event.status !== 'cancelled' && 'Nobody yet.' },
    { title: 'Waiting list', items: waiting, empty: false },
    { title: 'Not paid in time', items: signups.filter(({ state }) => state === 'expired'), empty: false },
    { title: 'Cancelled', items: signups.filter(({ state }) => state === 'cancelled'), empty: event.status === 'cancelled' && 'Nobody had signed up.' },
  ].filter(({ items, empty }) => items.length > 0 || empty)

  function changed(text: string) {
    setMessage({ text, isError: false })
    setVersion((v) => v + 1)
    onChanged()
  }

  async function run({ action, signup }: Question) {
    setBusy(true)
    setMessage(null)
    const result = await send(`/${event.id}/signups/${signup.id}`, 'POST', { action })
    setQuestion(null)
    setBusy(false)
    if (result.error !== undefined) return setMessage({ text: result.error, isError: true })
    const email = result.emailed === undefined ? '' : result.emailed ? ' The guest got an email.' : ' We could not email the guest, so please tell them yourself.'
    changed({
      paid_too_late: `The late payment of ${signup.name} is recorded.`,
      mark_paid: `${signup.name} is marked as paid.`,
      check_in: `${signup.name} is checked in.`,
      give_place: `${signup.name} has a place.`,
      cancel: `The signup of ${signup.name} is cancelled.`,
    }[action] + email)
  }

  return (
    <>
      {canAddGuest(event, now) && (adding
        ? <AddGuest event={event} onClose={() => setAdding(false)} onAdded={(name) => { setAdding(false); changed(`${name} is added.`) }} />
        : <Button size="lg" onClick={() => { setMessage(null); setAdding(true) }}><UserPlus size={16} aria-hidden /> Add a guest</Button>)}
      <p role={message?.isError ? 'alert' : 'status'} className={message ? cn('text-ui', message.isError ? 'text-risk' : 'text-ok') : 'hidden'}>{message?.text}</p>

      {groups.map(({ title, items, empty }) => (
        <section key={title} aria-label={title} className="border-t border-line pt-4">
          <h3 className="text-ui font-semibold text-ink">{title} {items.length > 0 && <span className="font-normal text-quiet tabular-nums">{items.length}</span>}</h3>
          {items.length === 0 && <p className="mt-1 text-ui text-muted">{empty}</p>}
          <ul className="mt-1">
            {items.map((signup) => (
              <SignupRow
                key={signup.id}
                signup={signup}
                isFree={event.price_mode === 'free'}
                actions={signupActions(signup, event, waiting[0]?.id ?? null, now)}
                busy={busy}
                // Checking in happens at the door, so it doesn't ask.
                onAction={(action) => (action === 'check_in' ? run({ action, signup }) : setQuestion({ action, signup }))}
              />
            ))}
          </ul>
        </section>
      ))}

      <ActionQuestion question={question} event={event} now={now} busy={busy} onClose={() => setQuestion(null)} onConfirm={() => question && run(question)} />
    </>
  )
}

type RowProps = { signup: Signup; isFree: boolean; actions: SignupAction[]; busy: boolean; onAction: (action: SignupAction) => void }

function SignupRow({ signup, isFree, actions, busy, onAction }: RowProps) {
  const display = useDisplay()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null)
  const { label, tone } = signupLabel(signup, isFree)
  const guestLink = () => `${window.location.origin}${signupPath(signup.access_token)}?lang=${signup.language}`

  async function copyLink() {
    setCopied(await navigator.clipboard.writeText(guestLink()).then(() => 'yes' as const, () => 'no' as const))
  }

  const givePlace = signup.payment_method === 'none' ? 'Move to signed up' : 'Give a place'

  return (
    <li className="border-b border-line last:border-0">
      <div className="flex min-h-13 items-center gap-2 py-1.5">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-chip text-left focus-visible:outline-2 focus-visible:outline-accent"
        >
          <ChevronDown size={16} aria-hidden className={cn('shrink-0 text-quiet transition-transform', !open && '-rotate-90')} />
          <span className="min-w-0">
            <span className="block truncate text-ui font-medium text-ink">{signup.name}</span>
            <span className="block truncate text-label text-muted tabular-nums">
              {[plural(signup.places, 'place'), signup.arrival_time && display.time(signup.arrival_time), signup.amount_cents > 0 && formatMoney(signup.amount_cents / 100, 'en')].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
        {actions.includes('check_in')
          ? <Button variant="primary" disabled={busy} onClick={() => onAction('check_in')}>Check in</Button>
          : actions.includes('give_place')
            ? <Button variant="primary" disabled={busy} onClick={() => onAction('give_place')}>{givePlace}</Button>
            : <Chip tone={tone}>{label}</Chip>}
      </div>

      {open && (
        <div className="flex flex-col gap-3 pb-4 pl-6">
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-ui">
            <Detail label="Number" value={signup.reference} />
            <Detail label="Status" value={label} />
            {signup.state === 'held' && signup.hold_expires_at && <Detail label="Held until" value={`${display.date(signup.hold_expires_at, { weekday: 'short' })}, ${display.time(signup.hold_expires_at)}`} />}
            <Detail label="Email" value={signup.email && <a href={`mailto:${signup.email}`} className="underline underline-offset-2">{signup.email}</a>} />
            <Detail label="Phone" value={signup.phone && <a href={`tel:${signup.phone.replace(/[^\d+]/g, '')}`} className="underline underline-offset-2">{signup.phone}</a>} />
            <Detail label="Language" value={signup.language.toUpperCase()} />
            {signup.note && <Detail label="Note" value={signup.note} />}
          </dl>
          <div className="flex flex-wrap gap-2">
            {!signup.erased_at && <Button onClick={copyLink}>Copy guest link</Button>}
            {actions.includes('mark_paid') && <Button disabled={busy} onClick={() => onAction('mark_paid')}>Mark paid</Button>}
            {actions.includes('paid_too_late') && <Button disabled={busy} onClick={() => onAction('paid_too_late')}>Payment arrived too late</Button>}
            {actions.includes('cancel') && <Button variant="danger" disabled={busy} onClick={() => onAction('cancel')}>Cancel this signup</Button>}
          </div>
          {copied && (
            <p role="status" className="text-label break-all text-muted">
              {copied === 'yes' ? 'Copied. Whoever has this link sees this signup, so send it only to the guest.' : `Copy it yourself: ${guestLink()}`}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

function Detail({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="break-words whitespace-pre-wrap text-ink">{value || '–'}</dd>
    </>
  )
}

type QuestionProps = { question: Question | null; event: EventWithTotals; now: Date; busy: boolean; onClose: () => void; onConfirm: () => void }

function ActionQuestion({ question, event, now, busy, onClose, onConfirm }: QuestionProps) {
  const display = useDisplay()
  const signup = question?.signup
  const amount = signup ? formatMoney(signup.amount_cents / 100, 'en') : ''
  const until = holdUntil(event, now)
  const tellThem = signup?.email ? 'The guest gets an email.' : 'We have no email address, so please tell them yourself.'

  const text = {
    mark_paid: { title: `Has ${signup?.name} paid ${amount}?`, confirm: 'Mark paid', body: 'This confirms the place and can’t be undone. The guest gets no email.' },
    check_in: { title: '', confirm: '', body: '' },
    paid_too_late: { title: `Did ${amount} from ${signup?.name} arrive too late?`, confirm: 'Yes, it arrived', body: `The place stays free. The signup is marked “Paid, refund”, and you agree with the guest what happens. It can’t be undone. ${tellThem}` },
    give_place: signup?.payment_method === 'none'
      ? { title: `Move ${signup.name} to signed up?`, confirm: 'Move to signed up', body: `The place is confirmed at once. ${tellThem}` }
      : { title: `Give ${signup?.name} a place?`, confirm: 'Give a place', body: `It is held until ${display.date(until, { weekday: 'long' })}, ${display.time(until)}. If ${amount} hasn’t been paid by then, the place becomes free again. ${tellThem}` },
    cancel: {
      title: `Cancel the signup of ${signup?.name}?`,
      confirm: 'Cancel signup',
      body: `${signup?.state === 'waiting' ? 'They leave the waiting list.' : 'The places become free again.'} It can’t be undone, and the guest gets no email.${signup?.paid_at ? ` ${amount} has already been paid: refund it by bank transfer, the app doesn’t.` : ''}`,
    },
  }[question?.action ?? 'check_in']

  return (
    <ConfirmDialog open={!!question} onClose={onClose} onConfirm={onConfirm} title={text.title} confirmLabel={text.confirm} cancelLabel="Go back" danger={question?.action === 'cancel'} busy={busy}>
      {text.body}
    </ConfirmDialog>
  )
}
