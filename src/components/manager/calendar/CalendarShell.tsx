'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import DayPanel from '@/components/manager/timetable/DayPanel'
import { useBookingSide } from '@/components/manager/timetable/useBookingSide'
import Button from '@/components/ui/Button'
import { Chip, FilterChip } from '@/components/ui/Chip'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { useBookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import { usePeriod } from '@/hooks/manager/calendar/usePeriod'
import { useSaveLimits } from '@/hooks/manager/settings/useSaveLimits'
import { useDay } from '@/hooks/manager/timetable/useDay'
import type { Room } from '@/lib/areas'
import { dateOf, minutesOfDay } from '@/lib/dates'
import { plural } from '@/lib/plural'
import { areaGuests, dayCell, isClosedOn, shifted, VIEW_LABELS, VIEW_UNITS, VIEWS, type CalendarBooking, type Period, type View } from '@/services/manager/calendar/period'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { areaOf, DAY_AREA_LABELS, DAY_AREAS, drawnBookings, gridRange, listedBookings, suggestedStart, type DayArea } from '@/services/manager/timetable/day'
import type { Day } from '@/services/manager/timetable/queries'
import type { TimetableBooking } from '@/services/manager/timetable/types'

type Props = {
  restaurantId: string
  rooms: Room[]
  initialPeriod: Period
  /** The day picked: it is in the side panel. */
  initialDay: Day
  /** The server's clock, so the first render is the same in the browser. */
  initialNow: string
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
/** Bookings listed in a day before "+3 more"; the week lists them all. */
const LISTED: Record<View, number> = { month: 0, '2w': 4, week: Infinity }
const METER = { ok: 'bg-ok-edge', wait: 'bg-wait-edge', risk: 'bg-risk' }
const AREA_TONES: Record<DayArea, string> = { inside: 'bg-seat-bg text-seat', terrace: 'bg-ok-bg text-ok', any: 'bg-control text-ink' }

/** The Calendar (#78): guests against the max for every day, and the picked day in the same side panel as the Timetable. */
export default function CalendarShell({ restaurantId, rooms, initialPeriod, initialDay, initialNow }: Props) {
  const display = useDisplay()
  const { period, isLoading, isFailed, show: showPeriod, reload: reloadPeriod } = usePeriod(restaurantId, initialPeriod, initialDay.date)
  const { day, date, show: showDay, reload: reloadDay, change, changeLimit } = useDay(restaurantId, initialDay)
  const [view, setView] = useState(initialPeriod.view)
  const [areas, setAreas] = useState<DayArea[]>([...DAY_AREAS])
  const [now] = useState(() => new Date(initialNow))
  const { saveDay } = useSaveLimits(restaurantId)
  const reload = () => { reloadDay(); reloadPeriod() }
  const changes = useBookingChanges((booking) => { change(booking); reloadPeriod() })
  const side = useBookingSide({ restaurantId, rooms, day, show: pick, reload, changes })

  const today = dateOf(now)
  const placeOf = (booking: CalendarBooking | TimetableBooking) => areaOf(booking, rooms)
  const counted = period.month ? period.days.filter((day) => day.startsWith(period.month!)) : period.days
  const perArea = areaGuests(period, counted, placeOf)
  const bookings = day.bookings ?? []
  const inAreas = bookings.filter((booking) => areas.includes(placeOf(booking)))

  // The address keeps the view and the day, so a reload or a link shows the same.
  useEffect(() => {
    const address = new URL(window.location.href)
    address.searchParams.set('view', view)
    address.searchParams.set('date', date)
    window.history.replaceState(window.history.state, '', address)
  }, [view, date])

  /** Picks a day; the days shown change only when it isn't among them. */
  function pick(wanted: string, nextView: View = view) {
    side.leaveDay()
    setView(nextView)
    showDay(wanted)
    const isInside = nextView === period.view && period.days.includes(wanted) && (!period.month || wanted.startsWith(period.month))
    showPeriod(nextView, wanted, isInside)
  }

  const title = period.month
    ? new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${period.month}-01T12:00:00Z`))
    : `${display.date(period.from, { year: false })} – ${display.date(period.to)}`

  return (
    <div className="-m-4 flex min-h-full flex-col md:-m-6">
      <div role="toolbar" aria-label="Calendar" className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-4 py-3 md:px-6">
        <div role="group" aria-label="Areas shown" className="flex flex-wrap gap-1.5">
          {DAY_AREAS.map((area) => {
            const isShown = areas.includes(area)
            return (
              <FilterChip key={area} pressed={isShown} title={isShown ? 'Counted. Click to leave out.' : 'Left out. Click to count.'} onClick={() => setAreas(isShown ? areas.filter((other) => other !== area) : [...areas, area])}>
                {DAY_AREA_LABELS[area]}
                <span className="text-label text-quiet tabular-nums">{perArea[area]}</span>
              </FilterChip>
            )
          })}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 aria-live="polite" className="text-title font-semibold tracking-tight text-ink tabular-nums">{title}</h1>
          <div className="flex items-center">
            <IconButton label={`Previous ${VIEW_UNITS[view]}`} onClick={() => pick(shifted(view, date, -1))}><ChevronLeft size={18} /></IconButton>
            <Button disabled={date === today} onClick={() => pick(today)}>Today</Button>
            <IconButton label={`Next ${VIEW_UNITS[view]}`} onClick={() => pick(shifted(view, date, 1))}><ChevronRight size={18} /></IconButton>
          </div>
          <div role="group" aria-label="Zoom" className="flex items-center rounded-control bg-control">
            <IconButton label="Zoom out" disabled={view === VIEWS[0]} onClick={() => pick(date, VIEWS[VIEWS.indexOf(view) - 1])}><Minus size={16} /></IconButton>
            <span aria-live="polite" className="w-16 text-center text-ui font-medium text-ink">{VIEW_LABELS[view]}</span>
            <IconButton label="Zoom in" disabled={view === VIEWS[VIEWS.length - 1]} onClick={() => pick(date, VIEWS[VIEWS.indexOf(view) + 1])}><Plus size={16} /></IconButton>
          </div>
          <Button variant="primary" disabled={day.date !== date} onClick={() => side.startDraft(date, suggestedStart(day.hours?.services ?? [], date === today ? minutesOfDay(now) : null), true)}>
            <Plus size={16} aria-hidden /> New reservation
          </Button>
        </div>
      </div>

      {isFailed && (
        <p role="alert" className="flex flex-wrap items-center gap-3 border-b border-line bg-risk-bg px-4 py-2.5 text-ui text-risk md:px-6">
          Not everything could be loaded, so this may be out of date. <Button onClick={reload}>Try again</Button>
        </p>
      )}

      <div className="flex flex-1 flex-col xl:flex-row">
        <div aria-busy={isLoading} className={cn('min-w-0 flex-1 px-4 pt-4 pb-8 transition-opacity md:px-6', isLoading && 'opacity-40')}>
          <p className="mb-3 text-label text-quiet tabular-nums">
            Each day shows booked guests against its max{period.limits ? ` (standard ${period.limits.standard})` : ''}. A dot after the max: the day has its own.
          </p>
          {areas.length === 0 && <p className="mb-3 rounded-card border border-dashed border-line-strong px-3 py-3 text-center text-ui text-muted">Pick an area above to count its guests.</p>}
          <div role="grid" aria-label={title} className="grid grid-cols-7 gap-1.5">
            <div role="row" className="contents">
              {WEEKDAYS.map((weekday) => <div key={weekday} role="columnheader" className="px-2 text-label font-medium text-quiet">{weekday}</div>)}
            </div>
            {Array.from({ length: period.days.length / 7 }, (_, week) => (
              <div key={week} role="row" className="contents">
                {period.days.slice(week * 7, week * 7 + 7).map((cellDate) => (
                  <DayCellButton
                    key={cellDate}
                    date={cellDate}
                    period={period}
                    view={period.view}
                    areas={areas}
                    placeOf={placeOf}
                    isToday={cellDate === today}
                    isPicked={cellDate === date}
                    isOtherMonth={!!period.month && !cellDate.startsWith(period.month)}
                    onPick={() => pick(cellDate)}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <aside aria-label="Day" className="border-t border-line px-4 py-5 md:px-6 xl:w-[348px] xl:shrink-0 xl:border-t-0 xl:border-l xl:px-5">
          {side.panel || (
            <div className={cn('flex flex-col gap-4 transition-opacity', day.date !== date && 'pointer-events-none opacity-40')}>
              <DayPanel
                day={day}
                listed={listedBookings(inAreas)}
                areaOf={placeOf}
                isFiltered={areas.length < DAY_AREAS.length}
                range={gridRange(day.hours?.services ?? [], drawnBookings(bookings))}
                today={today}
                selectedId={side.opened?.id ?? null}
                onOpen={side.open}
                onUndo={(booking) => changes.act(booking, 'undo')}
                onLimit={({ date: of, own: previous }, own) => saveDay(of, previous, own, (shown) => { changeLimit(of, shown); reloadPeriod() })}
              />
              <Link href={`/timetable?date=${date}`} className="self-start text-ui font-medium text-ink underline underline-offset-2">Open in Timetable</Link>
            </div>
          )}
        </aside>
      </div>

      {changes.dialog}
      {side.slideIn}
    </div>
  )
}

type CellProps = {
  date: string
  period: Period
  view: View
  areas: DayArea[]
  placeOf: (booking: CalendarBooking) => DayArea
  isToday: boolean
  isPicked: boolean
  isOtherMonth: boolean
  onPick: () => void
}

/** One day: guests against its max, Full, and in the closer views its bookings. */
function DayCellButton({ date, period, view, areas, placeOf, isToday, isPicked, isOtherMonth, onPick }: CellProps) {
  const display = useDisplay()
  const cell = dayCell(period, date, areas, placeOf)
  const isClosed = isClosedOn(period.closed, date)
  const listed = cell.bookings.slice(0, LISTED[view])
  const hidden = cell.bookings.length - listed.length
  const label = [
    display.date(date, { weekday: 'long', month: 'long' }),
    `${cell.booked} of ${cell.max} guests`,
    cell.hasOwnMax && 'max set for this day',
    cell.full?.toLowerCase(),
    isClosed && 'closed',
    plural(cell.bookings.length, 'booking'),
  ].filter(Boolean).join(', ')

  return (
    <div role="gridcell" className="min-w-0">
      <button
        type="button"
        aria-label={label}
        aria-pressed={isPicked}
        onClick={onPick}
        className={cn(
          'flex w-full cursor-pointer flex-col gap-1.5 rounded-card p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent',
          view === 'month' ? 'min-h-24 md:min-h-28' : view === '2w' ? 'min-h-52' : 'min-h-[28rem]',
          isPicked ? 'bg-surface ring-2 ring-ink ring-inset' : 'bg-panel hover:bg-hover',
          isOtherMonth && 'opacity-40',
        )}
      >
        <span className="flex w-full items-center justify-between gap-1">
          <span className="text-label text-quiet">{isClosed ? 'Closed' : ''}</span>
          <span className={cn('inline-flex h-[22px] min-w-6 items-center justify-center rounded-chip px-1.5 text-label font-semibold tabular-nums', isToday ? 'bg-today text-white' : 'text-muted')}>
            {Number(date.slice(8))}
          </span>
        </span>
        <span className="flex min-h-5 w-full flex-wrap items-center justify-between gap-1">
          <span className="text-ui font-semibold whitespace-nowrap text-ink tabular-nums">
            {cell.booked}<span className="font-normal text-muted"> / {cell.max}</span>
            {cell.hasOwnMax && <span title="Max set for this day" className="mb-0.5 ml-1 inline-block size-[5px] rounded-full bg-ink align-middle" />}
          </span>
          {cell.full && <Chip tone="risk">{cell.full}</Chip>}
        </span>
        <span aria-hidden className="relative block h-1 w-full overflow-hidden rounded-full bg-control">
          <span className={cn('absolute inset-y-0 left-0 rounded-full', METER[cell.tone])} style={{ width: `${cell.max > 0 ? Math.min(100, (cell.booked / cell.max) * 100) : cell.booked ? 100 : 0}%` }} />
        </span>
        {view === 'month' && cell.bookings.length > 0 && <span className="text-label text-quiet">{plural(cell.bookings.length, 'booking')}</span>}
        {listed.map((booking) => (
          <span key={booking.id} className={cn('block w-full truncate rounded-[5px] px-1.5 text-label leading-5 tabular-nums', AREA_TONES[placeOf(booking)])}>
            <span className="opacity-75">{display.time(booking.start_time)}</span> {bookingGuestName(booking)}
            {view === 'week' && <span className="block opacity-75">{plural(booking.party_size, 'guest')}</span>}
          </span>
        ))}
        {hidden > 0 && view !== 'month' && <span className="text-label text-quiet">+{hidden} more</span>}
      </button>
    </div>
  )
}
