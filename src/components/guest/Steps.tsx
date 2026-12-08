import type { ComponentProps, ReactNode } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/components/ui/cn'

/** Parts of the step-by-step guest pages: booking an event and booking a table. */

export const STEP_INPUT = 'h-13! rounded-[14px]! text-base!'

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'

type SectionProps = { id: string; number: number; title: string; question: string; state: 'done' | 'active' | 'locked'; children: ReactNode }

export function StepSection({ id, number, title, question, state, children }: SectionProps) {
  return (
    <section id={id} aria-label={title} inert={state === 'locked'} className={cn('scroll-mt-4 border-t border-line py-7 transition-opacity first-of-type:border-t-0 first-of-type:pt-0', state === 'locked' && 'opacity-30')}>
      <h2 className="mb-5 flex items-start gap-3.5 font-display text-[27px] leading-[1.08] font-semibold md:text-[32px]">
        <span className={cn('flex size-[30px] shrink-0 items-center justify-center rounded-full font-sans text-title tabular-nums', state === 'active' ? 'bg-primary text-on-primary' : state === 'done' ? 'bg-ok-bg text-ok' : 'bg-control text-muted')}>
          {state === 'done' ? <Check size={16} aria-hidden /> : number}
        </span>
        <span>{title}. <span className="text-quiet">{question}</span></span>
      </h2>
      {children}
    </section>
  )
}

/** After the next step has opened. */
export function scrollToStep(id: string) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' }), 60)
}

/** − and + */
export function RoundButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn('flex h-14 cursor-pointer items-center justify-center rounded-2xl border border-line-strong bg-surface transition-colors enabled:hover:bg-hover disabled:cursor-default disabled:opacity-30', FOCUS)}
      {...props}
    />
  )
}

export function NextButton(props: ComponentProps<'button'>) {
  return <button type="button" className={cn('mt-5 inline-flex min-h-13 cursor-pointer items-center rounded-[14px] bg-selected px-6 text-base font-semibold transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-45', FOCUS)} {...props} />
}

/** One of a few answers: a time, an area. */
export function ChoiceButton({ chosen, className, ...props }: ComponentProps<'button'> & { chosen: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={chosen}
      className={cn(
        'min-h-13 cursor-pointer rounded-[14px] border-2 px-4 text-[17px] font-semibold tabular-nums transition-colors disabled:cursor-default', FOCUS,
        chosen ? 'border-ink bg-selected' : 'border-line-strong bg-surface hover:bg-hover',
        className,
      )}
      {...props}
    />
  )
}

/** The last button of the page. */
export function SendButton(props: ComponentProps<'button'>) {
  return (
    <button
      type="button"
      className={cn('mt-5 flex min-h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-primary px-6 text-[17px] font-semibold tracking-[0.06em] text-on-primary uppercase transition-opacity hover:opacity-90 disabled:cursor-default disabled:opacity-45', FOCUS)}
      {...props}
    />
  )
}

type CheckboxProps = { id: string; checked: boolean; disabled?: boolean; error?: string; onChange: (checked: boolean) => void; children: ReactNode }

export function StepCheckbox({ id, checked, disabled, error, onChange, children }: CheckboxProps) {
  return (
    <div className="mt-4">
      <div className="flex items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.checked)}
          className={cn('mt-0.5 size-6 shrink-0 cursor-pointer accent-ok-edge', FOCUS)}
        />
        <label htmlFor={id} className={cn('cursor-pointer', error && 'text-risk')}>{children}</label>
      </div>
      {error && <p id={`${id}-error`} role="alert" className="mt-2 text-title text-risk">{error}</p>}
    </div>
  )
}

export function StepMessage({ children }: { children: ReactNode }) {
  return <p role="alert" className="mt-4 rounded-card bg-wait-bg px-4 py-3 font-medium text-wait">{children}</p>
}
