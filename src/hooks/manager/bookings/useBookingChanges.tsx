'use client'

import { useEffect, useRef, useState } from 'react'
import type { z } from 'zod'
import { sendChange, type ChangeResult } from '@/components/manager/send'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { useToast } from '@/components/ui/Toast'
import { bookingActions, DAY_FULL, type BookingAction } from '@/lib/bookings'
import { DAY_CLOSED } from '@/lib/opening-hours'
import type { bookingCreateSchema } from '@/schemas/manager/bookings'
import type { BookingChange } from '@/services/manager/bookings/types'

export const ACTION_LABELS: Record<BookingAction, string> = {
  confirm: 'Confirm', decline: 'Decline', seat: 'Seated', no_show: 'No-show', cancel: 'Cancel booking', undo: 'Undo',
}

const DONE: Record<BookingAction, string> = {
  confirm: 'Booking confirmed. The guest gets no email yet, so please tell them.',
  decline: 'Request declined. The guest gets no email yet, so please tell them.',
  seat: 'Marked as seated.',
  no_show: 'Marked as no-show.',
  cancel: 'Booking cancelled. The guest gets no email.',
  undo: 'Undone.',
}

type NewBooking = Omit<z.input<typeof bookingCreateSchema>, 'over_limit' | 'on_closed_date'>
type Question = { title: string; text: string; answer: (addAnyway: boolean) => void }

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
  const [question, setQuestion] = useState<Question | null>(null)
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

  /** Status changes are saved at once and say so; a no-show or cancellation can be taken back there. */
  async function act(id: string, action: BookingAction) {
    const result = await sendWithWarning<BookingChange>(`/api/manager/bookings/${id}/status`, { action })
    if (!result) return
    if (result.error !== undefined) return toast({ message: result.error })
    onChanged(result)
    toast({ message: DONE[action], onUndo: bookingActions(result).includes('undo') ? () => act(id, 'undo') : undefined })
  }

  /** Answers with the error to show, or null. */
  async function save(id: string, changes: Partial<BookingChange>): Promise<string | null> {
    const result = await sendChange<BookingChange>(`/api/manager/bookings/${id}`, 'PATCH', changes)
    if (result.error !== undefined) return result.error
    onChanged(result)
    return null
  }

  const add = (booking: NewBooking) => sendWithWarning<{ booking_number: string }>('/api/manager/bookings', booking)

  const dialog = (
    <ConfirmDialog
      open={!!question}
      onClose={() => question?.answer(false)}
      onConfirm={() => question?.answer(true)}
      title={question?.title ?? ''}
      confirmLabel="Add anyway"
      cancelLabel="Don’t add"
    >
      {question?.text}
    </ConfirmDialog>
  )

  return { act, save, add, dialog }
}

export type BookingChanges = ReturnType<typeof useBookingChanges>
