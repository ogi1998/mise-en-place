'use client'

import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePreferences } from '@/components/manager/layout/Preferences'
import { cn } from '@/components/ui/cn'
import IconButton from '@/components/ui/IconButton'
import { addMonths, dayOfWeek, daysInMonth, formatDate } from '@/lib/dates'

type Props = {
  label: string
  /** 'YYYY-MM-DD' of today; earlier days can't be picked. */
  today: string
  /** The chosen day, or both ends of a range. */
  selected: (string | null)[]
  /** Lightly marked, e.g. the days a package applies. */
  isInside?: (date: string) => boolean
  /** Days with a dot; the names are read out and shown as a tooltip. */
  marks?: Record<string, string[]>
  /** A number under every day, e.g. its guest limit. The description is read out. */
  dayValue?: (date: string) => { text: string; highlighted: boolean; description: string }
  onPick: (date: string) => void
}

/** A whole month that is always visible. */
export default function MonthCalendar({ label, today, selected, isInside, marks, dayValue, onPick }: Props) {
  const { preferences } = usePreferences()
  const [month, setMonth] = useState(() => {
    const first = selected.find(Boolean)
    return `${(first && first > today ? first : today).slice(0, 7)}-01`
  })
  const [year, monthNumber] = month.split('-').map(Number)
  const firstWeekday = preferences.weekStart === 'sunday' ? 0 : 1
  const lead = (dayOfWeek(month) - firstWeekday + 7) % 7
  const days = Array.from({ length: daysInMonth(year, monthNumber) }, (_, index) => `${month.slice(0, 8)}${String(index + 1).padStart(2, '0')}`)
  const weekdays = Array.from({ length: 7 }, (_, index) => ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][(firstWeekday + index) % 7])

  return (
    <div role="group" aria-label={label}>
      <div className="mb-1 flex items-center justify-between pl-1">
        <p aria-live="polite" className="text-sm font-semibold text-ink">{formatDate(month, 'en-GB', { month: 'long', year: 'numeric' })}</p>
        <div className="flex">
          <IconButton label="Previous month" disabled={month <= today} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={16} /></IconButton>
          <IconButton label="Next month" onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={16} /></IconButton>
        </div>
      </div>
      <div aria-hidden className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium text-muted">
        {weekdays.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-0.5 text-center">
        {days.map((date, index) => {
          const chosen = selected.includes(date)
          const others = marks?.[date]
          const value = dayValue?.(date)
          return (
            <button
              key={date}
              type="button"
              aria-pressed={chosen}
              aria-label={[formatDate(date, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), others && `already has ${others.join(', ')}`, value?.description].filter(Boolean).join(', ')}
              title={others?.join(', ')}
              disabled={date < today}
              onClick={() => onPick(date)}
              style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}
              className={cn(
                'relative cursor-pointer rounded-field text-ui tabular-nums transition-colors',
                'focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:text-quiet disabled:opacity-45',
                value ? 'h-14' : 'h-10',
                value ? cn(value.highlighted ? 'bg-info-bg text-info' : 'bg-surface text-ink enabled:hover:bg-hover', chosen && 'ring-2 ring-ink ring-inset')
                  : chosen ? 'bg-primary font-semibold text-on-primary' : isInside?.(date) ? 'bg-selected text-ink' : 'text-ink enabled:hover:bg-hover',
              )}
            >
              <span className={cn(date === today && 'font-bold underline underline-offset-4', value && 'block text-label')}>{index + 1}</span>
              {value && <span className={cn('block text-title', value.highlighted && 'font-semibold')}>{value.text}</span>}
              {others && <span aria-hidden className={cn('absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full', chosen ? 'bg-on-primary' : 'bg-muted')} />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
