'use client'

import { useId, type ComponentProps, type ReactNode } from 'react'
import { cn } from './cn'

type ControlProps = {
  id: string
  'aria-describedby': string | undefined
  'aria-invalid': boolean
}

type FieldProps = {
  label: string
  hint?: string
  error?: string
  className?: string
  /** Spread the given props on the control so label, hint and error are linked to it. */
  children: (control: ControlProps) => ReactNode
}

/**
 * Label + control + hint or error.
 *
 *   <Field label="Name" error={errors.name?.message}>
 *     {(control) => <Input {...control} {...register('name')} />}
 *   </Field>
 */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId()
  const note = error ?? hint
  const noteId = `${id}-note`

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-label font-medium text-muted">{label}</label>
      {children({ id, 'aria-describedby': note ? noteId : undefined, 'aria-invalid': !!error })}
      {note && (
        <p id={noteId} role={error ? 'alert' : undefined} className={cn('mt-1.5 text-label', error ? 'text-risk' : 'text-quiet')}>
          {note}
        </p>
      )}
    </div>
  )
}

// 16px text on phones: iOS zooms the page when a smaller field gets focus.
const CONTROL =
  'w-full rounded-field border border-line-strong bg-surface px-3 text-base text-ink placeholder:text-quiet md:text-ui ' +
  'focus:border-ink focus:outline-none aria-invalid:border-risk disabled:opacity-45'

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(CONTROL, 'h-11 md:h-[38px]', className)} {...props} />
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(CONTROL, 'h-11 [&>option]:bg-panel [&>option]:text-ink md:h-[38px]', className)} {...props} />
}

export function Textarea({ className, ...props }: ComponentProps<'textarea'>) {
  return <textarea className={cn(CONTROL, 'min-h-[72px] py-2.5 leading-normal', className)} {...props} />
}
