'use client'

import { cn } from './cn'

type Props<T extends string> = {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}

/** A few choices side by side; one is always picked. */
export default function Segmented<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full flex-wrap gap-0.5 rounded-control bg-control p-[3px]">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-10 cursor-pointer rounded-field px-3 text-ui whitespace-nowrap transition-colors md:h-[34px]',
            'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
            option.value === value ? 'bg-selected font-medium text-ink' : 'text-muted hover:text-ink',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
