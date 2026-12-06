import type { ComponentProps, ReactNode } from 'react'
import { cn } from './cn'

const TONES = {
  neutral: 'bg-control text-muted',
  ok: 'bg-ok-bg text-ok',
  wait: 'bg-wait-bg text-wait',
  seat: 'bg-seat-bg text-seat',
  info: 'bg-info-bg text-info',
  risk: 'bg-risk-bg text-risk',
}

export type ChipTone = keyof typeof TONES

/** Small status label, e.g. Confirmed or Awaiting payment. */
export function Chip({ tone = 'neutral', children }: { tone?: ChipTone; children: ReactNode }) {
  return (
    <span className={cn('inline-flex h-[22px] items-center gap-1.5 rounded-chip px-2 text-label font-medium whitespace-nowrap', TONES[tone])}>
      {children}
    </span>
  )
}

/** Round filter that stays pressed. Same size in both states, so picking one never moves the others. */
export function FilterChip({ pressed, className, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-ui font-medium whitespace-nowrap transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-40',
        pressed ? 'border-line-strong bg-selected text-ink' : 'border-transparent text-muted hover:bg-hover',
        className,
      )}
      {...props}
    />
  )
}
