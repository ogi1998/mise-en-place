'use client'

import { useState, type ComponentProps, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'
import { cn } from '@/components/ui/cn'
import { Input } from '@/components/ui/Field'
import type { EventInput } from '@/schemas/manager/events'
import { parsePrice } from '@/services/manager/events/form'

export type SectionProps = {
  form: UseFormReturn<EventInput>
  /** What is in the form right now. */
  values: EventInput
}

/** For register(): an empty field is "not set", not NaN. */
export const asNumber = { setValueAs: (value: unknown) => (value === '' || value === null ? null : Number(value)) }

export function Step({ number, title, done, children }: { number: number; title: string; done: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 border-b border-line pb-6">
      <h2 className="flex items-center gap-2.5 text-title font-semibold text-ink">
        <span className={cn('flex size-[26px] items-center justify-center rounded-full text-label font-semibold tabular-nums', done ? 'bg-ok-bg text-ok' : 'bg-control text-muted')}>
          {done ? <Check size={14} aria-label="Done" /> : number}
        </span>
        {title}
      </h2>
      {children}
    </section>
  )
}

type Choice<T extends string> = { value: T; label: string; note: string; disabled?: boolean }

/** Big buttons with an explanation; one is picked. */
export function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Choice<T>[]; onChange: (value: T) => void }) {
  return (
    <div role="group" aria-label={label} className="grid gap-2 sm:grid-cols-3">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          disabled={option.disabled}
          onClick={() => onChange(option.value)}
          className={cn(
            'flex min-h-16 cursor-pointer flex-col items-start gap-0.5 rounded-control border-2 px-3.5 py-2.5 text-left transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default disabled:opacity-45',
            option.value === value ? 'border-ink bg-selected' : 'border-transparent bg-control enabled:hover:bg-selected',
          )}
        >
          <span className="text-ui font-semibold text-ink">{option.label}</span>
          <span className="text-label text-muted">{option.note}</span>
        </button>
      ))}
    </div>
  )
}

/** A button that stays pressed: weekdays, arrival times. */
export function PressButton({ pressed, ...props }: ComponentProps<'button'> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'h-10 cursor-pointer rounded-field px-3 text-ui tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent md:h-9',
        'disabled:cursor-default disabled:opacity-45',
        pressed ? 'bg-primary font-semibold text-on-primary' : 'bg-control text-muted enabled:hover:text-ink',
      )}
      {...props}
    />
  )
}

type PriceProps = Omit<ComponentProps<'input'>, 'value' | 'onChange'> & { cents: number | null; onChange: (cents: number | null) => void }

/** Takes '45', '45,50' and '45.50'. Gives NaN for anything else, which the schema refuses with a message. */
export function PriceInput({ cents, onChange, ...props }: PriceProps) {
  const [text, setText] = useState(() => (cents ? (cents / 100).toFixed(2).replace('.', ',').replace(',00', '') : ''))
  return (
    <Input
      {...props}
      inputMode="decimal"
      placeholder="0,00"
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        onChange(parsePrice(event.target.value))
      }}
    />
  )
}
