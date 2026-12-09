'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { sendChange } from '@/components/manager/send'
import { takeNewReservationGuest } from '@/components/manager/ui/NewReservation'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import SidePanel from '@/components/ui/SidePanel'
import { useToast } from '@/components/ui/Toast'
import { INFORMED, useBookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { useSaveLimits } from '@/hooks/manager/settings/useSaveLimits'
import { eventGuests, limitOf } from '@/services/bookings/guest-limit'
import { useDay } from '@/hooks/manager/timetable/useDay'
import { openAreas, type Room } from '@/lib/areas'
import { guestsOf } from '@/lib/bookings'
import { addDays, dateOf, formatTime, minutesOfDay } from '@/lib/dates'
import { areaOf, clock, DAY_AREA_LABELS, DAY_AREAS, drawnBookings, gridRange, listedBookings, seatedGuests, suggestedStart, ZOOMS, type DayArea } from '@/services/manager/timetable/day'
import type { Day } from '@/services/manager/timetable/queries'
import { hasContent, newDraft, nudged, withGuest, type Draft } from '@/services/manager/timetable/draft'
import type { TimetableBooking } from '@/services/manager/timetable/types'
import BookingContextMenu, { type MenuAction } from './BookingContextMenu'
import BookingPanel from './BookingPanel'
import DayPanel from './DayPanel'
import EventGuests from './EventGuests'
import NewBookingPanel, { type Added } from './NewBookingPanel'
import Timeline, { type Moving } from './Timeline'

/** Wide enough for the side panel beside the timeline (Tailwind's xl); narrower, it slides in over the page. */
const WIDE = '(min-width: 80rem)'
const watchWidth = (onChange: () => void) => {
  const query = window.matchMedia(WIDE)
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}

type Props = {
  restaurantId: string
  initial: Day
  /** All rooms: they tell the area of bookings from before #65, and which areas a new booking offers. */
  rooms: Room[]
  openId: string | null
  /** Opened by "New reservation" elsewhere (Home, a guest's profile): the form starts open. */
  startsNew: boolean
  /** The server's clock, so the first render is the same in the browser. */
  initialNow: string
}

export default function TimetableShell({ restaurantId, initial, rooms, openId, startsNew, initialNow }: Props) {
  const display = useDisplay()
  const toast = useToast()
  const isWide = useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches, () => true)
  const { day, date, isLoading, isFailed, show, reload, change, changeLimit, hold } = useDay(restaurantId, initial)
  const changes = useBookingChanges(change)
  const { saveDay } = useSaveLimits(restaurantId)
  const [now, setNow] = useState(() => new Date(initialNow))
  const [areas, setAreas] = useState<DayArea[]>([...DAY_AREAS])
  const [zoom, setZoom] = useState(0)
  // Selected: marked on the timeline. Opened: its details are in the side panel.
  const [selectedId, setSelectedId] = useState(openId)
  const [openedId, setOpenedId] = useState(openId)
  const [menu, setMenu] = useState<{ booking: TimetableBooking; x: number; y: number } | null>(null)
  const [asked, setAsked] = useState<Moving | null>(null)
  const [draft, setDraft] = useState<Draft | null>(() =>
    startsNew ? newDraft(initial.date, suggestedStart(initial.hours?.services ?? [], initial.date === dateOf(initialNow) ? minutesOfDay(initialNow) : null), drawnBookings(initial.bookings ?? []).length) : null)
  const [isExpanded, setIsExpanded] = useState(startsNew)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  // Alt+← / → move the draft 15 minutes; with Shift they change its length. Also while typing in the form.
  useEffect(() => {
    if (!draft) return
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.ctrlKey || event.metaKey || (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight')) return
      // Otherwise the browser goes back or forward a page.
      event.preventDefault()
      const key = event.key
      setNotice(null)
      setDraft((current) => current && nudged(current, key, event.shiftKey))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [draft])

  // The guest it was opened for is known only in this tab (the server can't render it); and a reload shouldn't open the
  // form again. Read once, after the first render.
  useEffect(() => {
    if (!startsNew) return
    const timer = setTimeout(() => {
      const guest = takeNewReservationGuest()
      if (guest) setDraft((current) => current && withGuest(current, guest))
      const address = new URL(window.location.href)
      address.searchParams.delete('new')
      window.history.replaceState(window.history.state, '', address)
    })
    return () => clearTimeout(timer)
  }, [startsNew])

  const today = dateOf(now)
  const nowMinutes = day.date === today ? minutesOfDay(now) : null
  const bookings = day.bookings ?? []
  const placeOf = (booking: TimetableBooking) => areaOf(booking, rooms)
  const inAreas = bookings.filter((booking) => areas.includes(placeOf(booking)))
  const drawn = drawnBookings(inAreas)
  // Of all areas, so the hours don't jump when one is switched off.
  const range = gridRange(day.hours?.services ?? [], drawnBookings(bookings))
  const opened = bookings.find(({ id }) => id === openedId)

  function goTo(wanted: string) {
    setSelectedId(null)
    setOpenedId(null)
    setMenu(null)
    // A draft with something in it stays; an empty one goes.
    if (draft && !hasContent(draft)) closeDraft()
    show(wanted)
  }

  function open(booking: TimetableBooking) {
    setSelectedId(booking.id)
    if (draft && hasContent(draft)) return setNotice('Finish or close this booking to see details.')
    closeDraft()
    setOpenedId(booking.id)
  }

  /**
   * New reservation: at `start` on the day shown, on `line` (the toolbar: the first empty one). A draft with content moves
   * there and keeps it.
   */
  function startDraft(start: number, expanded: boolean, line = drawn.length) {
    setOpenedId(null)
    setNotice(null)
    setDraft((current) => (current && hasContent(current) ? { ...current, date: day.date, start, line } : newDraft(day.date, start, line)))
    setFocusRequest((count) => count + 1)
    if (expanded) setIsExpanded(true)
  }

  function closeDraft() {
    setDraft(null)
    setNotice(null)
    setIsExpanded(false)
  }

  function added({ id, date: of, message, informed }: Added) {
    closeDraft()
    setSelectedId(id)
    if (of === day.date) reload()
    else show(of)
    toast({ message: [message, informed && INFORMED[informed]].filter(Boolean).join(' '), onUndo: () => removeAdded(id, informed === 'sent') })
  }

  /** Undo of "added": the booking goes, as if it was never made. */
  async function removeAdded(id: string, isTold: boolean) {
    const result = await sendChange<{ told: boolean }>(`/api/manager/bookings/${id}`, 'DELETE')
    if (result.error !== undefined) return toast({ message: result.error })
    setSelectedId((current) => (current === id ? null : current))
    reload()
    toast({ message: ['Booking removed.', (result.told || isTold) && 'The guest already got the confirmation, so please tell them.'].filter(Boolean).join(' ') })
  }

  /** Dragged on the timeline: it waits there until staff answer. */
  async function move(booking: TimetableBooking, start: number) {
    setAsked({ id: booking.id, start })
    await moveTo(booking, { date: day.date, start: clock(start) })
    setAsked(null)
  }

  /** Asks first. A booking moved to another day takes the Timetable there, and stays open. */
  async function moveTo(booking: TimetableBooking, to: { date: string; start: string }) {
    const max = day.limit && limitOf(day.limit)
    const guests = guestsOf(bookings) + eventGuests(day.eventGuests ?? [])
    const isMoved = await changes.move(booking, to, [
      ...(booking.status === 'seated' ? ['These guests are already seated.'] : []),
      // Another day is checked by the server, which warns before it goes over.
      ...(to.date === day.date && max !== null && guests > max ? [`The day is over the max of ${max} guests (${guests}). Moving doesn’t change that.`] : []),
    ])
    if (isMoved && to.date !== day.date) show(to.date)
    return isMoved
  }

  async function pick(action: MenuAction, booking: TimetableBooking) {
    if (action === 'edit') return open(booking)
    if (action === 'clear_table') return toast({ message: (await changes.save(booking.id, { table_note: null })) ?? 'Table removed.' })
    if (action !== 'duplicate') return changes.act(booking, action)

    const copy = await changes.add({
      date: day.date,
      start: formatTime(booking.start_time),
      minutes: (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000,
      party_size: booking.party_size, table_note: booking.table_note, area_wish: booking.area_wish, guest_id: booking.guest_id, notes: booking.notes,
      allergy_note: booking.allergy_note, occasion: booking.occasion,
    })
    if (!copy) return
    toast({ message: copy.error ?? `Copied as ${copy.booking_number}.` })
    if (copy.error === undefined) reload()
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
    />
  )
  const details = !draft && opened && (
    <BookingPanel
      key={opened.id}
      booking={opened}
      changes={changes}
      areas={openAreas(rooms)}
      restaurantId={restaurantId}
      onMove={(to) => moveTo(opened, to)}
      onStale={reload}
      onClose={() => setOpenedId(null)}
      isInDialog={!isWide}
    />
  )

  return (
    <div className="-m-4 flex min-h-full flex-col md:-m-6">
      <div role="toolbar" aria-label="Timetable" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 md:px-6">
        <div role="group" aria-label="Areas shown" className="flex flex-wrap gap-1.5">
          {DAY_AREAS.map((area) => {
            const isShown = areas.includes(area)
            return (
              <FilterChip key={area} pressed={isShown} title={isShown ? 'Shown. Click to hide.' : 'Hidden. Click to show.'} onClick={() => setAreas(isShown ? areas.filter((other) => other !== area) : [...areas, area])}>
                {DAY_AREA_LABELS[area]}
                <span className="text-label text-quiet tabular-nums">{guestsOf(bookings.filter((booking) => placeOf(booking) === area))}</span>
              </FilterChip>
            )
          })}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 aria-live="polite" className="text-title font-semibold tracking-tight text-ink">{display.date(date, { weekday: 'long', month: 'long', year: false })}</h1>
          <div className="flex items-center">
            <IconButton label="Previous day" onClick={() => goTo(addDays(date, -1))}><ChevronLeft size={18} /></IconButton>
            <Button disabled={date === today} onClick={() => goTo(today)}>Today</Button>
            <IconButton label="Next day" onClick={() => goTo(addDays(date, 1))}><ChevronRight size={18} /></IconButton>
          </div>
          <div role="group" aria-label="Zoom" className="flex items-center rounded-control bg-control">
            <IconButton label="Zoom out" disabled={zoom === 0} onClick={() => setZoom(zoom - 1)}><Minus size={16} /></IconButton>
            <span aria-live="polite" className="w-9 text-center text-ui font-medium text-ink tabular-nums">{ZOOMS[zoom].label}</span>
            <IconButton label="Zoom in" disabled={zoom === ZOOMS.length - 1} onClick={() => setZoom(zoom + 1)}><Plus size={16} /></IconButton>
          </div>
          <Button variant="primary" disabled={isLoading} onClick={() => startDraft(suggestedStart(day.hours?.services ?? [], nowMinutes), true)}><Plus size={16} aria-hidden /> New reservation</Button>
        </div>
      </div>

      {isFailed && (
        <p role="alert" className="flex flex-wrap items-center gap-3 border-b border-line bg-risk-bg px-4 py-2.5 text-ui text-risk md:px-6">
          {day.date === date ? 'Not everything could be loaded, so this may be out of date.' : 'This day could not be loaded.'} <Button onClick={reload}>Try again</Button>
        </p>
      )}

      <div aria-busy={isLoading} className={cn('flex flex-1 flex-col transition-opacity xl:flex-row', day.date !== date && 'pointer-events-none opacity-40')}>
        <div className="min-w-0 flex-1 px-4 pt-3 pb-8 md:px-6">
          <EventGuests events={day.eventGuests} />
          {areas.length === 0 ? (
            <p className="rounded-card border border-dashed border-line-strong px-3 py-12 text-center text-ui text-muted">Pick an area above to see its bookings.</p>
          ) : (
            <Timeline
              key={day.date}
              bookings={drawn}
              areaOf={placeOf}
              range={range}
              zoom={ZOOMS[zoom].factor}
              now={nowMinutes}
              seated={seatedGuests(bookings)}
              selectedId={selectedId}
              onOpen={open}
              onMenu={(booking, x, y) => setMenu({ booking, x, y })}
              onAdd={(start, line) => startDraft(start, false, line)}
              draft={draft?.date === day.date ? draft : null}
              onDraft={(times) => { setNotice(null); setDraft((current) => current && { ...current, ...times }) }}
              onMove={move}
              asked={asked}
              onDragging={hold}
            />
          )}
          <p className="mt-3 text-label text-quiet">Every booking has its own line; the end is an estimate. Drag a booking to change its time; you confirm every move. Double-click an empty place to add a booking, right-click a booking for more.</p>
        </div>
        <aside aria-label="Day" className="border-t border-line px-4 py-5 md:px-6 xl:w-[348px] xl:shrink-0 xl:border-t-0 xl:border-l xl:px-5">
          {isWide && (form || details) ? (
            // Beside the timeline it stays in view and scrolls by itself, so the form never hides the day.
            <div className="sticky top-5 -mx-2 max-h-[calc(100dvh-6rem)] overflow-y-auto px-2 pb-2">{form ?? details}</div>
          ) : (
            <DayPanel
              day={day}
              listed={listedBookings(inAreas)}
              areaOf={placeOf}
              isFiltered={areas.length < DAY_AREAS.length}
              range={range}
              today={today}
              selectedId={selectedId}
              onOpen={open}
              onUndo={(booking) => changes.act(booking, 'undo')}
              onLimit={({ date: of, own: previous }, own) => saveDay(of, previous, own, (shown) => changeLimit(of, shown))}
            />
          )}
        </aside>
      </div>

      {changes.dialog}
      {menu && <BookingContextMenu {...menu} onAction={(action) => pick(action, menu.booking)} onClose={() => setMenu(null)} />}
      {/* Narrower (iPad), the form and the details slide in over the page. */}
      {!isWide && (
        <SidePanel open={!!(form || details)} onClose={form ? closeDraft : () => setOpenedId(null)} title={form ? 'New reservation' : 'Reservation'}>
          {form ?? details}
        </SidePanel>
      )}
    </div>
  )
}
