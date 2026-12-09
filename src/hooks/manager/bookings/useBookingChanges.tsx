'use client'

import { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { useRequests } from '@/components/manager/requests/Requests'
import { sendChange, type ChangeResult } from '@/components/manager/send'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { bookingActions, DAY_FULL, owesPackage, type BookingAction } from '@/lib/bookings'
import { dateOf, formatTime, instantAt } from '@/lib/dates'
import { formatMoney } from '@/lib/i18n/languages'
import { DAY_CLOSED } from '@/lib/opening-hours'
import type { GuestInformed } from '@/lib/messages/notify'
import { GUEST_MESSAGE_MAX, type bookingChangeSchema, type bookingCreateSchema, type bookingMoveSchema } from '@/schemas/manager/bookings'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageName } from '@/services/manager/bookings/package'
import type { BookingChange, StaffBooking } from '@/services/manager/bookings/types'

export const ACTION_LABELS: Record<BookingAction, string> = {
  confirm: 'Confirm', decline: 'Decline', mark_paid: 'Mark paid', seat: 'Seated', no_show: 'No-show', cancel: 'Cancel booking', undo: 'Undo',
}

/** With a package, Confirm only accepts the request: it is confirmed once it is paid. */
export const actionLabel = (action: BookingAction, booking: Parameters<typeof owesPackage>[0] & { status?: string }) =>
  action === 'confirm' && owesPackage(booking) ? 'Accept' : action === 'undo' && booking.status === 'seated' ? 'Undo seated' : ACTION_LABELS[action]

const DONE: Record<BookingAction, string> = {
  confirm: 'Booking confirmed.',
  decline: 'Request declined.',
  mark_paid: 'Paid, the booking is confirmed.',
  seat: 'Marked as seated.',
  no_show: 'Marked as no-show.',
  cancel: 'Booking cancelled.',
  undo: 'Undone.',
}

/** What staff need to know about the guest after a change. */
export const INFORMED: Record<GuestInformed, string> = {
  sent: 'The guest got an email.',
  failed: 'The email to the guest did not go out, so please tell them.',
  no_email: 'We have no email address, so please tell the guest.',
  over: 'No email was sent, because the booking has already started.',
}

type StatusAnswer = BookingChange & { informed?: GuestInformed; think_cancelled?: boolean }
type Target = Pick<StaffBooking, 'id' | 'guests' | 'start_time' | 'package' | 'package_count' | 'package_cents' | 'paid_at'>
/** null = keep the booking */
type TellChoice = { tell_guest: boolean; message: string | null } | null
/** What is asked before a booking is cancelled or moved. `email` null: the guest can't be told from here. */
type TellQuestion = { title: string; notes: string[]; email: string | null; noEmail?: string; confirm: string; confirmAndTell: string; keep: string; danger?: boolean; answer: (choice: TellChoice) => void }

const NO_EMAIL = 'We have no email address, so the guest can’t be told from here.'

type Movable = Pick<StaffBooking, 'id' | 'guests' | 'erased_at' | 'start_time' | 'end_time'>

type NewBooking = Omit<z.input<typeof bookingCreateSchema>, 'over_limit' | 'on_closed_date'>
type Question = { title: string; text: string; yes?: string; no?: string; answer: (yes: boolean) => void }

/** What staff may do anyway: the code of the refusal, and what the second request sends. */
const WARNINGS: Record<string, { title: string; confirm: object }> = {
  [DAY_FULL]: { title: 'Over the guest limit', confirm: { over_limit: true } },
  [DAY_CLOSED]: { title: 'Closed on this day', confirm: { on_closed_date: true } },
}

/**
 * Adds and changes bookings through the server. One per screen, which must render `dialog`: it asks before a booking goes
 * over the guest limit or on a closed date. `onChanged` puts the answer into the screen's list.
 */
export function useBookingChanges(onChanged: (change: BookingChange) => void) {
  const toast = useToast()
  const display = useDisplay()
  const { refresh } = useRequests()
  const [question, setQuestion] = useState<Question | null>(null)
  const [telling, setTelling] = useState<TellQuestion | null>(null)
  const isOnScreen = useRef(false)
  useEffect(() => {
    isOnScreen.current = true
    return () => { isOnScreen.current = false }
  }, [])

  async function askToTell(question: Omit<TellQuestion, 'answer'>): Promise<TellChoice> {
    const choice = await new Promise<TellChoice>((answer) => setTelling({ ...question, answer }))
    setTelling(null)
    return choice
  }

  /** null = staff saw the warning and decided not to. A day can be closed and full, then it asks twice. */
  async function sendWithWarning<T extends object>(url: string, body: object, words?: Pick<Question, 'yes' | 'no'>): Promise<ChangeResult<T> | null> {
    const result = await sendChange<T>(url, 'POST', body)
    // The Undo message stays when staff go to another page; there the warning is only shown.
    const warning = result.error === undefined ? undefined : WARNINGS[result.code ?? '']
    if (result.error === undefined || !warning || !isOnScreen.current) return result
    const text = result.error
    const addAnyway = await new Promise<boolean>((answer) => setQuestion({ title: warning.title, text, ...words, answer }))
    setQuestion(null)
    return addAnyway ? sendWithWarning<T>(url, { ...body, ...warning.confirm }, words) : null
  }

  /** Status changes are saved at once and say so; a no-show or cancellation can be taken back there. Cancel asks first, and whether to tell the guest. */
  async function act(booking: Target, action: BookingAction): Promise<boolean> {
    const { id, guests, start_time } = booking
    // The guest gets the confirmation at once, so a wrong click can't be taken back.
    if (action === 'mark_paid') {
      const text = `${formatMoney((booking.package_cents ?? 0) / 100, 'en')} from ${bookingGuestName({ guests })} for ${packageName(booking)}. The booking is then confirmed.`
      const isPaid = await new Promise<boolean>((answer) => setQuestion({ title: 'Has the payment arrived?', text, yes: 'Yes, it is paid', no: 'Not yet', answer }))
      setQuestion(null)
      if (!isPaid) return false
    }
    let choice: TellChoice = null
    if (action === 'cancel') {
      const isAhead = Date.parse(start_time) > Date.now()
      choice = await askToTell({
        title: `Cancel the reservation of ${bookingGuestName({ guests })}?`, email: isAhead ? guests?.email ?? null : null, danger: true,
        notes: booking.paid_at ? ['The package is already paid. Refund it by bank transfer; the app doesn’t.'] : [],
        noEmail: !guests ? undefined : isAhead ? NO_EMAIL : 'The booking has already started, so no email goes out.',
        confirm: 'Cancel reservation', confirmAndTell: 'Cancel and tell the guest', keep: 'Keep reservation',
      })
      if (!choice) return false
    }
    const result = await sendWithWarning<StatusAnswer>(`/api/manager/bookings/${id}/status`, { action, ...choice })
    if (!result) return false
    // Also after an error: someone else may have answered.
    await refresh()
    if (result.error !== undefined) {
      toast({ message: result.error })
      return false
    }
    const { informed, think_cancelled, ...change } = result
    onChanged(change)
    const about = informed ? INFORMED[informed]
      : think_cancelled ? 'The guest thinks it is cancelled, so please tell them.'
      : action === 'cancel' && guests ? 'The guest was not told.' : ''
    toast({ message: [change.status === 'awaiting_payment' && action === 'confirm' ? 'Accepted. The booking now waits for the payment.' : DONE[action], about].filter(Boolean).join(' '), onUndo: bookingActions(change).includes('undo') ? () => void act(booking, 'undo') : undefined })
    return true
  }

  /**
   * Asks first; nothing moves until staff answer. `to.start` is 'HH:MM'. `notes`: what staff should know before they decide.
   * Answers whether it moved.
   */
  async function move(booking: Movable, to: { date: string; start: string }, notes: string[] = []): Promise<boolean> {
    const name = bookingGuestName(booking)
    const isOver = Date.parse(instantAt(to.date, to.start).toISOString()) <= Date.now()
    const email = isOver ? null : booking.guests?.email ?? null
    const isOtherDay = to.date !== dateOf(booking.start_time)
    const time = `${isOtherDay ? `${display.date(to.date, { year: false })}, ` : ''}${display.time(to.start)}`
    const choice = await askToTell({
      title: `Move ${name} to ${time}?`, email, notes,
      noEmail: !booking.guests || isOver ? undefined : NO_EMAIL,
      confirm: 'Move booking', confirmAndTell: 'Move and tell the guest', keep: 'Keep the old time',
    })
    if (!choice) return false
    const result = await sendMove(booking.id, { ...to, moved_from: booking.start_time, ...choice })
    if (!result) return false
    const { change, informed } = result
    const about = informed ? INFORMED[informed] : email ? 'The guest was not told.' : ''
    toast({ message: [`${name} moved to ${time}.`, about].filter(Boolean).join(' '), onUndo: () => undoMove(booking, change.start_time, informed === 'sent' ? time : null) })
    return true
  }

  /** Back to where it was, and never with an email. `told`: the time the guest has been told. */
  async function undoMove(booking: Movable, moved_from: string, told: string | null) {
    const result = await sendMove(booking.id, {
      date: dateOf(booking.start_time), start: formatTime(booking.start_time), minutes: (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000, moved_from,
    })
    if (result) toast({ message: [`${bookingGuestName(booking)} is back at ${display.time(booking.start_time)}.`, told && `The guest already got the email about ${told}, so please tell them.`].filter(Boolean).join(' ') })
  }

  async function sendMove(id: string, body: z.input<typeof bookingMoveSchema>) {
    const result = await sendWithWarning<BookingChange & { informed?: GuestInformed }>(`/api/manager/bookings/${id}/move`, body, { yes: 'Move anyway', no: 'Keep the old time' })
    if (!result) return null
    await refresh()
    if (result.error !== undefined) {
      toast({ message: result.error })
      return null
    }
    const { informed, ...change } = result
    onChanged(change)
    return { change, informed }
  }

  /** Answers with the error to show, or null. */
  async function save(id: string, changes: Partial<BookingChange>): Promise<string | null> {
    const result = await sendChange<BookingChange>(`/api/manager/bookings/${id}`, 'PATCH', changes)
    if (result.error !== undefined) return result.error
    onChanged(result)
    return null
  }

  /**
   * A change from the details panel (#77), only while nobody else has changed the booking since `updated_at`. Answers with
   * the booking as saved, or an error with a `code` (over the guest limit, or changed by someone else).
   */
  async function edit(booking: Pick<StaffBooking, 'id' | 'updated_at'>, changes: z.input<typeof bookingChangeSchema>): Promise<ChangeResult<BookingChange>> {
    const result = await sendChange<BookingChange>(`/api/manager/bookings/${booking.id}`, 'PATCH', { ...changes, seen: booking.updated_at })
    if (result.error === undefined) onChanged(result)
    return result
  }

  const add = (booking: NewBooking) => sendWithWarning<{ booking_number: string; informed?: GuestInformed }>('/api/manager/bookings', booking)

  const dialog = (
    <>
      <ConfirmDialog
        open={!!question}
        onClose={() => question?.answer(false)}
        onConfirm={() => question?.answer(true)}
        title={question?.title ?? ''}
        confirmLabel={question?.yes ?? 'Add anyway'}
        cancelLabel={question?.no ?? 'Don’t add'}
      >
        {question?.text}
      </ConfirmDialog>
      {telling && <TellDialog {...telling} />}
    </>
  )

  return { act, save, edit, add, move, dialog }
}

export type BookingChanges = ReturnType<typeof useBookingChanges>

/** Whether to tell the guest is a choice: they may have asked for it themselves on the phone. */
function TellDialog({ title, notes, email, noEmail, confirm, confirmAndTell, keep, danger, answer }: TellQuestion) {
  const [isTicked, setIsTicked] = useState(true)
  const [message, setMessage] = useState('')
  const tells = !!email && isTicked

  return (
    <ConfirmDialog
      open
      danger={danger}
      onClose={() => answer(null)}
      onConfirm={() => answer({ tell_guest: tells, message: tells ? message.trim() || null : null })}
      title={title}
      confirmLabel={tells ? confirmAndTell : confirm}
      cancelLabel={keep}
    >
      {notes.map((note) => <p key={note} className="mb-3">{note}</p>)}
      {!email && noEmail && <p>{noEmail}</p>}
      {email && (
        <label className="flex cursor-pointer items-start gap-2.5 text-ink">
          <input type="checkbox" checked={isTicked} onChange={(event) => setIsTicked(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink" />
          <span className="min-w-0 break-words">Email the guest at {email}</span>
        </label>
      )}
      {tells && (
        <Field label="Message to the guest (optional)" hint="Sent as you write it, so use the guest’s language." className="mt-4">
          {(control) => <Textarea {...control} value={message} maxLength={GUEST_MESSAGE_MAX} rows={3} onChange={(event) => setMessage(event.target.value)} />}
        </Field>
      )}
    </ConfirmDialog>
  )
}
