'use client'

import { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import { useRequests } from '@/components/manager/requests/Requests'
import { sendChange, type ChangeResult } from '@/components/manager/send'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { Field, Textarea } from '@/components/ui/Field'
import { useToast } from '@/components/ui/Toast'
import { bookingActions, DAY_FULL, owesPackage, type BookingAction } from '@/lib/bookings'
import { formatMoney } from '@/lib/i18n/languages'
import { DAY_CLOSED } from '@/lib/opening-hours'
import type { GuestInformed } from '@/lib/messages/notify'
import { GUEST_MESSAGE_MAX, type bookingCreateSchema } from '@/schemas/manager/bookings'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { packageName } from '@/services/manager/bookings/package'
import type { BookingChange, StaffBooking } from '@/services/manager/bookings/types'

export const ACTION_LABELS: Record<BookingAction, string> = {
  confirm: 'Confirm', decline: 'Decline', mark_paid: 'Mark paid', seat: 'Seated', no_show: 'No-show', cancel: 'Cancel booking', undo: 'Undo',
}

/** With a package, Confirm only accepts the request: it is confirmed once it is paid. */
export const actionLabel = (action: BookingAction, booking: Parameters<typeof owesPackage>[0]) => (action === 'confirm' && owesPackage(booking) ? 'Accept' : ACTION_LABELS[action])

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
type CancelChoice = { tell_guest: boolean; message: string | null } | null
type Cancelling = { name: string; email: string; isPaid: boolean; answer: (choice: CancelChoice) => void }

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
  const { refresh } = useRequests()
  const [question, setQuestion] = useState<Question | null>(null)
  const [cancelling, setCancelling] = useState<Cancelling | null>(null)
  const isOnScreen = useRef(false)
  useEffect(() => {
    isOnScreen.current = true
    return () => { isOnScreen.current = false }
  }, [])

  /** null = staff saw the warning and decided not to. A day can be closed and full, then it asks twice. */
  async function sendWithWarning<T extends object>(url: string, body: object): Promise<ChangeResult<T> | null> {
    const result = await sendChange<T>(url, 'POST', body)
    // The Undo message stays when staff go to another page; there the warning is only shown.
    const warning = result.error === undefined ? undefined : WARNINGS[result.code ?? '']
    if (result.error === undefined || !warning || !isOnScreen.current) return result
    const text = result.error
    const addAnyway = await new Promise<boolean>((answer) => setQuestion({ title: warning.title, text, answer }))
    setQuestion(null)
    return addAnyway ? sendWithWarning<T>(url, { ...body, ...warning.confirm }) : null
  }

  /** Status changes are saved at once and say so; a no-show or cancellation can be taken back there. Cancel asks whether to tell the guest. */
  async function act(booking: Target, action: BookingAction) {
    const { id, guests, start_time } = booking
    // The guest gets the confirmation at once, so a wrong click can't be taken back.
    if (action === 'mark_paid') {
      const text = `${formatMoney((booking.package_cents ?? 0) / 100, 'en')} from ${bookingGuestName({ guests })} for ${packageName(booking)}. The booking is then confirmed.`
      const isPaid = await new Promise<boolean>((answer) => setQuestion({ title: 'Has the payment arrived?', text, yes: 'Yes, it is paid', no: 'Not yet', answer }))
      setQuestion(null)
      if (!isPaid) return
    }
    const email = guests?.email
    let choice: CancelChoice = null
    if (action === 'cancel' && email && Date.parse(start_time) > Date.now()) {
      choice = await new Promise<CancelChoice>((answer) => setCancelling({ name: bookingGuestName({ guests }), email, isPaid: !!booking.paid_at, answer }))
      setCancelling(null)
      if (!choice) return
    }
    const result = await sendWithWarning<StatusAnswer>(`/api/manager/bookings/${id}/status`, { action, ...choice })
    if (!result) return
    // Also after an error: someone else may have answered.
    await refresh()
    if (result.error !== undefined) return toast({ message: result.error })
    const { informed, think_cancelled, ...change } = result
    onChanged(change)
    const about = informed ? INFORMED[informed]
      : think_cancelled ? 'The guest thinks it is cancelled, so please tell them.'
      : action === 'cancel' && guests ? 'The guest was not told.' : ''
    toast({ message: [change.status === 'awaiting_payment' && action === 'confirm' ? 'Accepted. The booking now waits for the payment.' : DONE[action], about].filter(Boolean).join(' '), onUndo: bookingActions(change).includes('undo') ? () => act(booking, 'undo') : undefined })
  }

  /** Answers with the error to show, or null. */
  async function save(id: string, changes: Partial<BookingChange>): Promise<string | null> {
    const result = await sendChange<BookingChange>(`/api/manager/bookings/${id}`, 'PATCH', changes)
    if (result.error !== undefined) return result.error
    onChanged(result)
    return null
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
      {cancelling && <CancelDialog {...cancelling} />}
    </>
  )

  return { act, save, add, dialog }
}

export type BookingChanges = ReturnType<typeof useBookingChanges>

/** Whether to tell the guest is a choice: they may have asked for it themselves on the phone. */
function CancelDialog({ name, email, isPaid, answer }: Cancelling) {
  const [tells, setTells] = useState(true)
  const [message, setMessage] = useState('')

  return (
    <ConfirmDialog
      open
      danger
      onClose={() => answer(null)}
      onConfirm={() => answer({ tell_guest: tells, message: tells ? message.trim() || null : null })}
      title={`Cancel the booking of ${name}?`}
      confirmLabel={tells ? 'Cancel and tell the guest' : 'Cancel booking'}
      cancelLabel="Keep booking"
    >
      {isPaid && <p className="mb-3">The package is already paid. Refund it by bank transfer; the app doesn’t.</p>}
      <label className="flex cursor-pointer items-start gap-2.5 text-ink">
        <input type="checkbox" checked={tells} onChange={(event) => setTells(event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-ink" />
        <span className="min-w-0 break-words">Email the guest at {email}</span>
      </label>
      {tells && (
        <Field label="Message to the guest (optional)" hint="Sent as you write it, so use the guest’s language." className="mt-4">
          {(control) => <Textarea {...control} value={message} maxLength={GUEST_MESSAGE_MAX} rows={3} onChange={(event) => setMessage(event.target.value)} />}
        </Field>
      )}
    </ConfirmDialog>
  )
}
