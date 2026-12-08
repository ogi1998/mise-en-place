'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/components/ui/cn'
import { clampLimit, MAX_GUEST_LIMIT, readLimit } from '@/lib/bookings'

type Props = {
  /** What the number is, e.g. "Standard guest limit". */
  label: string
  value: number
  min: 0 | 1
  /** How much − and + change. */
  step: number
  compact?: boolean
  onChange: (value: number) => void
}

/** − number +. A typed number counts on Enter or when the field is left, so "120" doesn't save "1" on the way. */
export default function LimitStepper({ label, value, min, step, compact, onChange }: Props) {
  const [draft, setDraft] = useState<string | null>(null)
  const button = cn(
    'inline-flex shrink-0 cursor-pointer items-center justify-center rounded-field bg-control text-ink transition-colors hover:bg-selected',
    'focus-visible:outline-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-30',
    compact ? 'size-10 md:size-8' : 'size-10',
  )

  function commit() {
    const typed = draft === null ? null : readLimit(draft, min)
    setDraft(null)
    if (typed !== null && typed !== value) onChange(typed)
  }

  return (
    <div role="group" aria-label={label} className="flex items-center gap-1.5">
      <button type="button" aria-label={`${step} fewer`} title={`${step} fewer`} disabled={value <= min} onClick={() => onChange(clampLimit(value - step, min))} className={button}>
        <Minus size={16} aria-hidden />
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        aria-label={label}
        value={draft ?? value}
        onFocus={(event) => event.target.select()}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') setDraft(null)
        }}
        className={cn(
          'rounded-field border border-line-strong bg-surface text-center font-semibold text-ink tabular-nums focus:border-ink focus:outline-none',
          compact ? 'h-10 w-14 text-base md:h-8 md:text-title' : 'h-10 w-20 text-heading',
        )}
      />
      <button type="button" aria-label={`${step} more`} title={`${step} more`} disabled={value >= MAX_GUEST_LIMIT} onClick={() => onChange(clampLimit(value + step, min))} className={button}>
        <Plus size={16} aria-hidden />
      </button>
    </div>
  )
}
