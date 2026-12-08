'use client'

import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react'
import { useDisplay } from '@/components/manager/layout/Preferences'
import GuestMeter from '@/components/manager/ui/GuestMeter'
import LimitStepper from '@/components/manager/ui/LimitStepper'
import { addDays, today } from '@/lib/dates'
import type { DayHours } from '@/lib/opening-hours'
import { limitOf, type DayLimit } from '@/services/bookings/guest-limit'

type TimetableHeaderProps = {
  date: string
  onDateChange: (date: string) => void
  /** Guests of the day and the most it may have; without a limit nothing is shown. */
  guests?: number
  limit?: DayLimit | null
  /** null = use the standard again */
  onLimitChange?: (limit: DayLimit, own: number | null) => void
  /** Shown when the day is closed or has holiday hours. */
  hours?: DayHours | null
  eventNames?: string[]
}

export default function TimetableHeader({ date, onDateChange, guests = 0, limit = null, onLimitChange, hours, eventNames }: TimetableHeaderProps) {
  const display = useDisplay()
  const isClosed = hours?.services.length === 0
  const dayNote = !hours ? null
    : hours.source === 'closed_date' ? `Closed${hours.label ? `: ${hours.label}` : ''}`
    : hours.source === 'holiday' ? isClosed ? `Closed online: ${hours.label}` : `Holiday hours · ${hours.services.map(({ from, to }) => `${display.time(from)}–${display.time(to)}`).join(', ')}`
    : isClosed ? 'Closed by the opening hours' : null

  return (
    <div className="flex min-h-12 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-black/6 bg-white px-6 py-2">
      <button
        onClick={() => onDateChange(addDays(date, -1))}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-black/8 text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
      >
        <ChevronLeft className="h-3.5 w-3.5" />
      </button>

      <button
        onClick={() => onDateChange(addDays(date, 1))}
        className="flex h-7 w-7 items-center justify-center rounded-md border border-black/8 text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
      >
        <ChevronRight className="h-3.5 w-3.5" />
      </button>

      <p className="text-[13px] font-medium text-[#1a1a18]">
        {display.date(date, { weekday: 'long', month: 'long' })}
      </p>

      {dayNote && (
        <span className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${
          isClosed
            ? 'bg-red-50 text-red-600'
            : 'bg-amber-50 text-amber-700'
        }`}>
          {dayNote}
        </span>
      )}

      {eventNames && eventNames.length > 0 && (
        <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50 text-blue-700">
          {eventNames.length === 1 ? eventNames[0] : `${eventNames.length} events`}
        </span>
      )}

      {date !== today() && (
        <button
          onClick={() => onDateChange(today())}
          className="flex items-center gap-1.5 rounded-md border border-black/8 px-2.5 py-1 text-[11px] text-black/40 transition-colors hover:border-black/15 hover:text-black/70"
        >
          <CalendarDays className="h-3 w-3" />
          Today
        </button>
      )}

      {limit && <GuestMeter guests={guests} limit={limitOf(limit)} />}
      {/* Not for past days, nor while another day is loading. */}
      {limit && onLimitChange && limit.date === date && date >= today() && (
        <div className="flex items-center gap-2">
          <span className="text-label text-muted">Max</span>
          <LimitStepper key={date} compact label="Max guests for this day" value={limitOf(limit)} min={0} step={1} onChange={(own) => onLimitChange(limit, own)} />
          {limit.own === null
            ? <span className="text-label text-muted">Standard</span>
            : (
              <button
                type="button"
                title={`Set for this day. The standard is ${limit.standard}.`}
                onClick={() => onLimitChange(limit, null)}
                className="cursor-pointer text-label font-medium text-ink underline underline-offset-2"
              >
                Use the standard
              </button>
            )}
        </div>
      )}
    </div>
  )
}