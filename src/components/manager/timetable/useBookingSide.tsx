'use client'

import { useState, useSyncExternalStore, type ReactNode } from 'react'
import { sendChange } from '@/components/manager/send'
import SidePanel from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { INFORMED, type BookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { useTableSuggestions } from '@/hooks/manager/timetable/useTableSuggestions'
import { openAreas, openTableCodes, type Room } from '@/lib/areas'
import { guestsOf } from '@/lib/bookings'
import { eventGuests, limitOf } from '@/services/bookings/guest-limit'
import { hasContent, newDraft, type Draft } from '@/services/manager/timetable/draft'
import type { Day } from '@/services/manager/timetable/queries'
import type { TimetableBooking } from '@/services/manager/timetable/types'
import BookingPanel from './BookingPanel'
import NewBookingPanel, { type Added } from './NewBookingPanel'

/** Wide enough for the side panel beside the page (Tailwind's xl); narrower, it slides in over the page. */
const WIDE = '(min-width: 80rem)'
const watchWidth = (onChange: () => void) => {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

type Options = {
  restaurantId: string
  rooms: Room[]
  /** The day of the side panel: the one on the Timetable, the one picked on the Calendar. */
  day: Day
  /** Shows another day: after a booking moved or was added there. */
  show: (date: string) => void
  /** Loads again what the page shows. */
  reload: () => void
  changes: BookingChanges
  openId?: string | null
  /** Opened with a new booking already started. */
  initialDraft?: Draft | null
  /** A booking was just added. */
  onAdded?: (id: string) => void
  /** Undo took an added booking away again. */
  onRemoved?: (id: string) => void
}

/**
 * The side panel of the Timetable and the Calendar (#76–#78): the form for a new booking, or the details of one, with the
 * same actions, questions and Undo on both pages. Below wide screens they slide in over the page.
 */
export function useBookingSide({ restaurantId, rooms, day, show, reload, changes, openId = null, initialDraft = null, onAdded, onRemoved }: Options) {
  const toast = useToast()
  const isWide = useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches, () => true)
  const [openedId, setOpenedId] = useState(openId)
  const [draft, setDraft] = useState<Draft | null>(initialDraft)
  const [isExpanded, setIsExpanded] = useState(!!initialDraft)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)
  const bookings = day.bookings ?? []
  const tables = useTableSuggestions(restaurantId, openTableCodes(rooms))
  const opened = bookings.find(({ id }) => id === openedId)

  /** Details of a booking; not over a new one that has something in it. Answers whether they opened. */
  function open(booking: TimetableBooking): boolean {
    if (draft && hasContent(draft)) {
      setNotice('Finish or close this booking to see details.')
      return false
    }
    closeDraft()
    setOpenedId(booking.id)
    return true
  }

  /** A new booking on `date` at `start`; one with content moves there and keeps it. */
  function startDraft(date: string, start: number, expanded: boolean, line = 0) {
    setOpenedId(null)
    setNotice(null)
    setDraft((current) => (current && hasContent(current) ? { ...current, date, start, line } : newDraft(date, start, line)))
    setFocusRequest((count) => count + 1)
    if (expanded) setIsExpanded(true)
  }

  function closeDraft() {
    setDraft(null)
    setNotice(null)
    setIsExpanded(false)
  }

  /** Changing the day: details close, and a draft with nothing in it. */
  function leaveDay() {
    setOpenedId(null)
    if (draft && !hasContent(draft)) closeDraft()
  }

  function added({ id, date: of, message, informed }: Added) {
    closeDraft()
    onAdded?.(id)
    if (of === day.date) reload()
    else show(of)
    toast({ message: [message, informed && INFORMED[informed]].filter(Boolean).join(' '), onUndo: () => removeAdded(id, informed === 'sent') })
  }

  /** Undo of "added": the booking goes, as if it was never made. */
  async function removeAdded(id: string, isTold: boolean) {
    const result = await sendChange<{ told: boolean }>(`/api/manager/bookings/${id}`, 'DELETE')
    if (result.error !== undefined) return toast({ message: result.error })
    onRemoved?.(id)
    setOpenedId((current) => (current === id ? null : current))
    reload()
    toast({ message: ['Booking removed.', (result.told || isTold) && 'The guest already got the confirmation, so please tell them.'].filter(Boolean).join(' ') })
  }

  /** Asks first. A booking moved to another day takes the page there, and stays open. */
  async function moveTo(booking: TimetableBooking, to: { date: string; start: string }) {
    const max = day.limit && limitOf(day.limit)
    const guests = guestsOf(bookings) + eventGuests(day.eventGuests ?? [])
    const isMoved = await changes.move(booking, to, [
      ...(booking.status === 'seated' ? ['These guests are already seated.'] : []),
      // Another day is checked by the server, which warns before it goes over.
      ...(to.date === day.date && max !== null && guests > max ? [`The day is over the max of ${max} guests (${guests}). Moving doesn’t change that.`] : []),
    ])
    if (isMoved) {
      if (to.date !== day.date) show(to.date)
      else reload()
    }
    return isMoved
  }

  const form = draft && (
    <NewBookingPanel
      draft={draft}
      onChange={(next) => { setNotice(null); setDraft(next) }}
      onClose={closeDraft}
      onAdded={added}
      areas={openAreas(rooms)}
      isExpanded={isExpanded}
      onExpand={setIsExpanded}
      notice={notice}
      focusRequest={focusRequest}
      isInDialog={!isWide}
      tables={tables}
    />
  )
  const details = !draft && opened && (
    <BookingPanel
      key={opened.id}
      booking={opened}
      changes={changes}
      areas={openAreas(rooms)}
      tables={tables}
      onMove={(to) => moveTo(opened, to)}
      onStale={reload}
      onClose={() => setOpenedId(null)}
      isInDialog={!isWide}
    />
  )

  /** Beside the page on wide screens: the form or the details, else null (the page shows its day). */
  const panel: ReactNode = isWide && (form || details)
    // It stays in view and scrolls by itself, so it never hides the page.
    ? <div className="sticky top-5 -mx-2 max-h-[calc(100dvh-6rem)] overflow-y-auto px-2 pb-2">{form ?? details}</div>
    : null

  /** Narrower (iPad), the form and the details slide in over the page. */
  const slideIn: ReactNode = !isWide && (
    <SidePanel open={!!(form || details)} onClose={form ? closeDraft : () => setOpenedId(null)} title={form ? 'New reservation' : 'Reservation'}>
      {form ?? details}
    </SidePanel>
  )

  return { draft, setDraft, notice, setNotice, opened, open, startDraft, closeDraft, leaveDay, moveTo, panel, slideIn }
}
