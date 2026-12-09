'use client'

import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { Users } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import { STATUS } from '@/components/manager/ui/status'
import { cn } from '@/components/ui/cn'
import { plural } from '@/lib/plural'
import { bookingGuestName } from '@/services/manager/bookings/guest-name'
import { clock, DAY_AREA_LABELS, draggedStart, endOf, lineCount, positionOf, startOf, timeAt, type DayArea, type Range } from '@/services/manager/timetable/day'
import { draggedDraft, endOf as draftEnd, type Draft, type DraftGrip } from '@/services/manager/timetable/draft'
import type { TimetableBooking } from '@/services/manager/timetable/types'

type Props = {
  /** In the order of their lines */
  bookings: TimetableBooking[]
  areaOf: (booking: TimetableBooking) => DayArea
  range: Range
  zoom: number
  /** Minutes since midnight; null when it isn't today */
  now: number | null
  seated: number
  selectedId: string | null
  onOpen: (booking: TimetableBooking) => void
  onMenu: (booking: TimetableBooking, x: number, y: number) => void
  /** Minutes since midnight, and the line staff pointed at. */
  onAdd: (start: number, line: number) => void
  /** The new booking being filled in, when it is on this day. */
  draft: Draft | null
  onDraft: (times: Pick<Draft, 'start' | 'minutes'>) => void
  /** A booking was dropped at another time; it stays where it is until staff answer. */
  onMove: (booking: TimetableBooking, start: number) => void
  /** The move staff are being asked about */
  asked: Moving | null
  /** While a booking is dragged the list must not change under the pointer. */
  onDragging: (isDragging: boolean) => void
}

export type Moving = { id: string; start: number }

const HOUR = 60
/** Below this an hour gets too narrow to read; the timeline then scrolls sideways. */
const MIN_HOUR_WIDTH = 80

/** Every booking on its own line. The line means nothing, and the end is only an estimate, so the bars fade out. */
export default function Timeline({ bookings, areaOf, range, zoom, now, seated, selectedId, onOpen, onMenu, onAdd, draft, onDraft, onMove, asked, onDragging }: Props) {
  const display = useDisplay()
  const scroller = useRef<HTMLDivElement>(null)
  const hours = Array.from({ length: (range.to - range.from) / HOUR + 1 }, (_, index) => range.from + index * HOUR)
  const isNowShown = now !== null && now >= range.from && now <= range.to
  const start = isNowShown ? now : bookings.length ? startOf(bookings[0]) : null

  // When it doesn't fit, it opens where something happens. Not again while staff look around.
  const startAt = useRef(start)
  useEffect(() => {
    const element = scroller.current
    if (element && startAt.current !== null) element.scrollLeft = (positionOf(startAt.current, range) / 100) * element.scrollWidth - 80
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the screen opens
  }, [])

  const lines = lineCount(bookings.length)
  const draftLine = draft && Math.min(draft.line, lines - 1)

  function add(list: HTMLElement, x: number, target: EventTarget | null) {
    const { left, width } = list.getBoundingClientRect()
    const line = Number((target as HTMLElement | null)?.closest<HTMLElement>('[data-line]')?.dataset.line ?? lines - 1)
    onAdd(timeAt((x - left) / width, range), line)
  }

  // Tap and hold half a second adds too: a double tap is not reliably a double-click on an iPad.
  const hold = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null)
  const held = useRef(0)
  const stopHold = () => {
    if (hold.current) clearTimeout(hold.current.timer)
    hold.current = null
  }
  function startHold(event: PointerEvent<HTMLElement>) {
    if (event.pointerType === 'mouse' || (event.target as HTMLElement).closest('button, [data-draft]')) return
    stopHold()
    const list = event.currentTarget, { clientX: x, clientY: y, target } = event
    hold.current = { x, y, timer: setTimeout(() => { hold.current = null; held.current = Date.now(); add(list, x, target) }, 500) }
  }
  useEffect(() => stopHold, [])

  return (
    <div ref={scroller} className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label="Timeline">
      <div className="relative" style={{ width: `${zoom * 100}%`, minWidth: ((range.to - range.from) / HOUR) * MIN_HOUR_WIDTH * zoom }}>
        <div aria-hidden className="relative h-14 border-b border-line text-label text-muted tabular-nums">
          {hours.map((hour, index) => (
            <span key={hour} className={cn('absolute bottom-1.5 whitespace-nowrap', index === 0 ? '' : index === hours.length - 1 ? '-translate-x-full' : '-translate-x-1/2')} style={{ left: `${positionOf(hour, range)}%` }}>{hour === 24 * HOUR ? '24:00' : display.time(clock(hour))}</span>
          ))}
        </div>
        {hours.slice(0, -1).flatMap((hour) => [hour, hour + HOUR / 2]).slice(1).map((time) => (
          <span key={time} aria-hidden className={cn('pointer-events-none absolute top-14 bottom-0 border-l border-line', time % HOUR !== 0 && 'border-dashed')} style={{ left: `${positionOf(time, range)}%` }} />
        ))}

        <ul
          aria-label="Bookings by time"
          onDoubleClick={(event) => add(event.currentTarget, event.clientX, event.target)}
          onPointerDown={startHold}
          onPointerMove={(event) => { if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 10) stopHold() }}
          onPointerUp={stopHold}
          onPointerCancel={stopHold}
          // Holding would open the browser's own menu on a touch screen.
          onContextMenu={(event) => { if (hold.current || Date.now() - held.current < 800) event.preventDefault() }}
          title="Double-click (or tap and hold) to add a booking"
          className="relative cursor-copy touch-manipulation select-none [-webkit-touch-callout:none]"
        >
          {Array.from({ length: lines }, (_, line) => (
            <li key={bookings[line]?.id ?? line} data-line={line} className="relative h-[34px] border-b border-line">
              {bookings[line] && <Bar booking={bookings[line]} area={areaOf(bookings[line])} range={range} isSelected={bookings[line].id === selectedId} asked={asked?.id === bookings[line].id ? asked.start : null} onOpen={onOpen} onMenu={onMenu} onMove={onMove} onDragging={onDragging} />}
              {draft && line === draftLine && <DraftBar draft={draft} range={range} onDraft={onDraft} onDragging={onDragging} />}
            </li>
          ))}
        </ul>

        {isNowShown && (
          <div className="pointer-events-none absolute top-8 bottom-0 z-10 w-0.5 -translate-x-1/2 bg-now" style={{ left: `${positionOf(now, range)}%` }}>
            <p className={cn('absolute bottom-full mb-0.5 rounded-chip bg-primary px-2 py-1 text-label whitespace-nowrap text-on-primary tabular-nums', positionOf(now, range) > 85 ? 'right-0' : positionOf(now, range) < 15 ? 'left-0' : 'left-1/2 -translate-x-1/2')}>
              {display.time(clock(now))} · <span className="font-semibold">{seated}</span> at the table
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

/** The new booking on its line: the body moves it, the grips change one end. Pressing it never takes the cursor out of the form. */
function DraftBar({ draft, range, onDraft, onDragging }: { draft: Draft; range: Range } & Pick<Props, 'onDraft' | 'onDragging'>) {
  const display = useDisplay()
  const drag = useRef<{ grip: DraftGrip; x: number; width: number; from: Draft } | null>(null)
  const left = positionOf(draft.start, range)

  function press(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || !event.isPrimary) return
    const grip = ((event.target as HTMLElement).closest<HTMLElement>('[data-grip]')?.dataset.grip ?? 'move') as DraftGrip
    // Keeps the focus where it is, and the double-click from adding another.
    event.preventDefault()
    event.stopPropagation()
    drag.current = { grip, x: event.clientX, width: event.currentTarget.closest('li')!.getBoundingClientRect().width, from: draft }
    event.currentTarget.setPointerCapture(event.pointerId)
    onDragging(true)
  }
  function pull(event: PointerEvent) {
    const current = drag.current
    if (!current) return
    const next = draggedDraft(current.from, current.grip, ((event.clientX - current.x) / current.width) * (range.to - range.from), range)
    if (next.start !== draft.start || next.minutes !== draft.minutes) onDraft(next)
  }
  function end() {
    if (!drag.current) return
    drag.current = null
    onDragging(false)
  }
  const grip = 'absolute inset-y-0 z-10 flex w-3 cursor-ew-resize touch-none items-center justify-center after:h-3.5 after:w-0.5 after:rounded-full after:bg-current after:opacity-60'

  return (
    <div
      data-draft
      role="group"
      aria-label={`New booking, ${display.time(clock(draft.start))} to ${display.time(clock(draftEnd(draft)))}. Drag to move it; Alt and the arrow keys move it too.`}
      onDoubleClick={(event) => event.stopPropagation()}
      onPointerDown={press}
      onPointerMove={pull}
      onPointerUp={end}
      onPointerCancel={end}
      onMouseDown={(event) => event.preventDefault()}
      style={{ left: `${left}%`, width: `${positionOf(draftEnd(draft), range) - left}%` }}
      className="absolute inset-y-[3px] z-20 flex items-center rounded-chip border-2 border-dashed border-ink bg-selected text-label text-ink shadow-raised"
    >
      <span data-grip="start" title="Drag to change the start" className={cn(grip, 'left-0')} />
      <span className="@container flex h-full min-w-0 flex-1 cursor-grab touch-none items-center gap-2 overflow-hidden px-3.5 active:cursor-grabbing">
        <span className="min-w-0 flex-1 truncate font-semibold">{draft.name.trim() || 'New booking'}</span>
        {/* A narrow bar keeps the name: the times are in the form. */}
        <span className="hidden shrink-0 tabular-nums @min-[190px]:inline">{display.time(clock(draft.start))}–{display.time(clock(draftEnd(draft)))}</span>
        <span className="flex shrink-0 items-center gap-1 tabular-nums"><Users size={13} aria-hidden />{draft.guests || '–'}</span>
      </span>
      <span data-grip="end" title="Drag to change the end" className={cn(grip, 'right-0')} />
    </div>
  )
}

const TONES: Record<DayArea, string> = {
  inside: 'from-seat-bg text-seat',
  terrace: 'from-ok-bg text-ok',
  any: 'from-control text-ink',
}

/** `asked`: where it would go, in minutes */
type BarProps = { booking: TimetableBooking; area: DayArea; range: Range; isSelected: boolean; asked: number | null } & Pick<Props, 'onOpen' | 'onMenu' | 'onMove' | 'onDragging'>

/** Below this many pixels it is a click. */
const DRAG_FROM = 5

function Bar({ booking, area, range, isSelected, asked, onOpen, onMenu, onMove, onDragging }: BarProps) {
  const display = useDisplay()
  const name = bookingGuestName(booking)
  const left = positionOf(startOf(booking), range)
  const { label } = STATUS[booking.status]
  // Not confirmed yet: staff must be able to tell them apart at a glance.
  const isOpen = booking.status === 'requested' || booking.status === 'awaiting_payment'
  const [draggedTo, setDraggedTo] = useState<number | null>(null)
  const drag = useRef<{ x: number; width: number; isMoving: boolean } | null>(null)
  /** The browser sends a click after every drag. */
  const skipsClick = useRef(false)
  const target = draggedTo ?? asked

  /** Only sideways counts: the line means nothing. */
  const targetAt = (x: number) => draggedStart(booking, ((x - drag.current!.x) / drag.current!.width) * (range.to - range.from), range)

  function press(event: PointerEvent<HTMLButtonElement>) {
    skipsClick.current = false
    if (event.button !== 0 || !event.isPrimary) return
    drag.current = { x: event.clientX, width: event.currentTarget.parentElement!.getBoundingClientRect().width, isMoving: false }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pull(event: PointerEvent) {
    if (!drag.current) return
    if (!drag.current.isMoving) {
      if (Math.abs(event.clientX - drag.current.x) < DRAG_FROM) return
      drag.current.isMoving = true
      onDragging(true)
    }
    setDraggedTo(targetAt(event.clientX))
  }

  function end(event: PointerEvent | null) {
    const isMoving = drag.current?.isMoving
    const start = event && isMoving ? targetAt(event.clientX) : null
    drag.current = null
    if (!isMoving) return
    skipsClick.current = true
    setDraggedTo(null)
    onDragging(false)
    if (start !== null && start !== startOf(booking)) onMove(booking, start)
  }

  const bar = (
    <button
      type="button"
      aria-label={`${name}, ${display.time(booking.start_time)} to ${display.time(booking.end_time)}, ${plural(booking.party_size, 'guest')}, ${DAY_AREA_LABELS[area]}, ${label}`}
      title={`${name} · ${display.time(booking.start_time)}–${display.time(booking.end_time)} · ${label}`}
      onClick={() => { if (!skipsClick.current) onOpen(booking) }}
      onPointerDown={press}
      onPointerMove={pull}
      onPointerUp={end}
      onPointerCancel={() => end(null)}
      onKeyDown={(event) => { if (event.key === 'Escape') end(null) }}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => {
        event.preventDefault()
        // The menu key of a keyboard has no place on the screen.
        const box = event.currentTarget.getBoundingClientRect()
        onMenu(booking, event.clientX || box.left, event.clientY || box.bottom)
      }}
      style={{ left: `${left}%`, width: `${positionOf(endOf(booking), range) - left}%` }}
      className={cn(
        '@container absolute inset-y-[3px] flex touch-pan-y items-center gap-2 overflow-hidden rounded-chip bg-linear-to-r from-[calc(100%-56px)] to-transparent px-2.5 text-left text-label',
        'focus-visible:outline-2 focus-visible:outline-accent', TONES[area],
        isOpen && 'border border-dashed border-wait-edge',
        isSelected && 'outline-2 outline-ink',
        draggedTo !== null ? 'cursor-grabbing' : 'cursor-grab',
        target !== null && 'opacity-40',
      )}
    >
      {booking.status === 'seated' && <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" />}
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      {isOpen && <span className="hidden shrink-0 text-wait @min-[260px]:inline">{label}</span>}
      <span className="hidden shrink-0 tabular-nums opacity-80 @min-[200px]:inline">{display.time(booking.start_time)}</span>
      {booking.table_note && <span className="hidden max-w-20 shrink-0 truncate rounded-[5px] bg-panel px-1.5 @min-[150px]:inline">{booking.table_note}</span>}
      <span className="flex shrink-0 items-center gap-1 tabular-nums"><Users size={13} aria-hidden />{booking.party_size}</span>
    </button>
  )
  if (target === null) return bar

  const targetLeft = positionOf(target, range)
  return (
    <>
      {bar}
      <span
        aria-hidden
        style={{ left: `${targetLeft}%`, width: `${positionOf(target + endOf(booking) - startOf(booking), range) - targetLeft}%` }}
        className="pointer-events-none absolute inset-y-[3px] z-10 flex items-center justify-between gap-2 overflow-hidden rounded-chip border-2 border-dashed border-ink bg-panel px-2 text-label whitespace-nowrap text-ink"
      >
        <span className="font-semibold tabular-nums">{display.time(clock(target))}</span>
        <span className="truncate">{name}</span>
      </span>
    </>
  )
}
