'use client'

import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import BookingModal from '@/components/manager/ui/BookingModal'
import Button from '@/components/ui/Button'
import { FilterChip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { useToast } from '@/components/ui/Toast'
import { useBookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { useSaveLimits } from '@/hooks/manager/settings/useSaveLimits'
import { eventGuests, limitOf } from '@/services/bookings/guest-limit'
import { useDay } from '@/hooks/manager/timetable/useDay'
import { guestsOf } from '@/lib/bookings'
import { addDays, dateOf, formatTime, minutesOfDay } from '@/lib/dates'
import { areaOf, clock, DAY_AREA_LABELS, DAY_AREAS, drawnBookings, gridRange, listedBookings, seatedGuests, suggestedStart, ZOOMS, type DayArea } from '@/services/manager/timetable/day'
import type { Day } from '@/services/manager/timetable/queries'
import type { TimetableArea, TimetableBooking } from '@/services/manager/timetable/types'
import BookingContextMenu, { type MenuAction } from './BookingContextMenu'
import DayPanel from './DayPanel'
import EventGuests from './EventGuests'
import NewBookingModal from './NewBookingModal'
import Timeline, { type Moving } from './Timeline'

type Props = {
  restaurantId: string
  initial: Day
  /** All rooms: they tell the area of bookings from before #65. */
  rooms: TimetableArea[]
  openId: string | null
  /** The server's clock, so the first render is the same in the browser. */
  initialNow: string
}

export default function TimetableShell({ restaurantId, initial, rooms, openId, initialNow }: Props) {
  const display = useDisplay()
  const toast = useToast()
  const { day, date, isLoading, isFailed, show, reload, change, changeLimit, hold } = useDay(restaurantId, initial)
  const changes = useBookingChanges(change)
  const { saveDay } = useSaveLimits(restaurantId)
  const [now, setNow] = useState(() => new Date(initialNow))
  const [areas, setAreas] = useState<DayArea[]>([...DAY_AREAS])
  const [zoom, setZoom] = useState(0)
  const [selectedId, setSelectedId] = useState(openId)
  const [menu, setMenu] = useState<{ booking: TimetableBooking; x: number; y: number } | null>(null)
  const [newStart, setNewStart] = useState<number | null>(null)
  const [asked, setAsked] = useState<Moving | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const today = dateOf(now)
  const nowMinutes = day.date === today ? minutesOfDay(now) : null
  const bookings = day.bookings ?? []
  const placeOf = (booking: TimetableBooking) => areaOf(booking, rooms)
  const inAreas = bookings.filter((booking) => areas.includes(placeOf(booking)))
  // Of all areas, so the hours don't jump when one is switched off.
  const range = gridRange(day.hours?.services ?? [], drawnBookings(bookings))
  const selected = bookings.find(({ id }) => id === selectedId)

  function goTo(wanted: string) {
    setSelectedId(null)
    setMenu(null)
    show(wanted)
  }

  async function move(booking: TimetableBooking, start: number) {
    const max = day.limit && limitOf(day.limit)
    const guests = guestsOf(bookings) + eventGuests(day.eventGuests ?? [])
    setAsked({ id: booking.id, start })
    await changes.move(booking, { date: day.date, start: clock(start) }, [
      ...(booking.status === 'seated' ? ['These guests are already seated.'] : []),
      ...(max !== null && guests > max ? [`The day is over the max of ${max} guests (${guests}). Moving doesn’t change that.`] : []),
    ])
    setAsked(null)
  }

  async function pick(action: MenuAction, booking: TimetableBooking) {
    if (action === 'edit') return setSelectedId(booking.id)
    if (action === 'clear_table') return toast({ message: (await changes.save(booking.id, { table_note: null })) ?? 'Table removed.' })
    if (action !== 'duplicate') return changes.act(booking, action)

    const copy = await changes.add({
      date: day.date,
      start: formatTime(booking.start_time),
      minutes: (Date.parse(booking.end_time) - Date.parse(booking.start_time)) / 60_000,
      party_size: booking.party_size, table_note: booking.table_note, area_wish: booking.area_wish, guest_id: booking.guest_id, notes: booking.notes,
    })
    if (!copy) return
    toast({ message: copy.error ?? `Copied as ${copy.booking_number}.` })
    if (copy.error === undefined) reload()
  }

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
          <Button variant="primary" disabled={isLoading} onClick={() => setNewStart(suggestedStart(day.hours?.services ?? [], nowMinutes))}><Plus size={16} aria-hidden /> New reservation</Button>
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
              bookings={drawnBookings(inAreas)}
              areaOf={placeOf}
              range={range}
              zoom={ZOOMS[zoom].factor}
              now={nowMinutes}
              seated={seatedGuests(bookings)}
              selectedId={selectedId}
              onOpen={(booking) => setSelectedId(booking.id)}
              onMenu={(booking, x, y) => setMenu({ booking, x, y })}
              onAdd={setNewStart}
              onMove={move}
              asked={asked}
              onDragging={hold}
            />
          )}
          <p className="mt-3 text-label text-quiet">Every booking has its own line; the end is an estimate. Drag a booking to change its time; you confirm every move. Double-click an empty place to add a booking, right-click a booking for more.</p>
        </div>
        <aside aria-label="Day" className="border-t border-line px-4 py-5 md:px-6 xl:w-[348px] xl:shrink-0 xl:border-t-0 xl:border-l xl:px-5">
          <DayPanel
            day={day}
            listed={listedBookings(inAreas)}
            areaOf={placeOf}
            isFiltered={areas.length < DAY_AREAS.length}
            range={range}
            today={today}
            selectedId={selectedId}
            onOpen={(booking) => setSelectedId(booking.id)}
            onUndo={(booking) => changes.act(booking, 'undo')}
            onLimit={({ date: of, own: previous }, own) => saveDay(of, previous, own, (shown) => changeLimit(of, shown))}
          />
        </aside>
      </div>

      {changes.dialog}
      {menu && <BookingContextMenu {...menu} onAction={(action) => pick(action, menu.booking)} onClose={() => setMenu(null)} />}
      {/* These two have fixed light colours until #76 and #77. */}
      <div className="theme-light text-ink">
        {selected && <BookingModal key={selected.id} booking={selected} onClose={() => setSelectedId(null)} changes={changes} restaurantId={restaurantId} />}
        {newStart !== null && <NewBookingModal restaurantId={restaurantId} date={day.date} startTime={clock(newStart)} onClose={() => setNewStart(null)} add={changes.add} onCreated={reload} />}
      </div>
    </div>
  )
}
