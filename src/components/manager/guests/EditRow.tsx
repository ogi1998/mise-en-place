'use client'

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/components/ui/cn'
import { today } from '@/lib/dates'
import { FIRST_BIRTHDAY, guestFieldSchemas } from '@/schemas/manager/guests'
import type { GuestFields } from '@/services/manager/guests/types'

export type SaveField = (field: keyof GuestFields, value: GuestFields[keyof GuestFields]) => Promise<string | null>

type Props = {
  field: keyof GuestFields
  label: string
  value: string | null
  /** Saves one field; answers with an error to show, or null. */
  onSave: SaveField
  /** Closed with a value that can't be saved. */
  onLost: (message: string) => void
  type?: 'text' | 'email' | 'tel' | 'date'
  placeholder?: string
  /** Makes it a choice, saved at once. */
  options?: { value: string; label: string }[]
  multiline?: boolean
  /** Beside the field, e.g. a button to call. */
  action?: ReactNode
}

const CONTROL =
  'min-w-0 flex-1 rounded-field border border-transparent bg-transparent px-2.5 text-base text-ink transition-colors placeholder:text-quiet hover:bg-hover md:text-ui ' +
  'focus:border-line-strong focus:bg-surface focus:outline-none aria-invalid:border-risk [&>option]:bg-panel [&>option]:text-ink'

/** One line of the profile: looks like text, edits in place, saves on leaving it. Enter leaves it, Esc takes the change back. */
export default function EditRow({ field, label, value, onSave, onLost, type = 'text', placeholder, options, multiline, action }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [error, setError] = useState('')
  const sent = useRef<string | null>(null)

  async function save(typed: string) {
    const parsed = guestFieldSchemas[field].safeParse(typed)
    if (!parsed.success) return setError(parsed.error.issues[0].message)
    if ((parsed.data ?? '') === (value ?? '')) return reset()
    if (sent.current === typed) return
    sent.current = typed
    setError('')
    const problem = await onSave(field, parsed.data)
    sent.current = null
    if (problem) return setError(problem)
    // Unless they went on typing meanwhile.
    setDraft((current) => (current === typed ? null : current))
  }

  function reset() {
    setDraft(null)
    setError('')
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Enter' && !multiline) {
      event.preventDefault()
      event.currentTarget.blur()
    }
    if (event.key === 'Escape' && draft !== null) {
      // Takes back the change; only the next Esc closes the panel.
      event.preventDefault()
      event.stopPropagation()
      reset()
    }
  }

  // Closing the panel takes the field away without a blur, and the change must not be lost.
  const onClosed = useRef(() => {})
  useEffect(() => {
    onClosed.current = () => {
      if (draft === null || sent.current === draft) return
      const parsed = guestFieldSchemas[field].safeParse(draft)
      if (!parsed.success) onLost(`${label} was not saved: ${parsed.error.issues[0].message}`)
      else if ((parsed.data ?? '') !== (value ?? '')) void onSave(field, parsed.data)
    }
  })
  useEffect(() => () => onClosed.current(), [])

  const control = {
    id,
    value: draft ?? value ?? '',
    placeholder,
    'aria-invalid': !!error,
    'aria-describedby': error ? `${id}-error` : undefined,
    onKeyDown,
    onBlur: () => { if (draft !== null) void save(draft) },
  }

  return (
    <div>
      <div className={cn('flex gap-2', multiline ? 'flex-col' : 'items-center')}>
        <label htmlFor={id} className={multiline ? 'sr-only' : 'w-28 shrink-0 text-ui text-muted'}>{label}</label>
        {options ? (
          <select {...control} onBlur={undefined} onChange={(event) => { setDraft(event.target.value); void save(event.target.value) }} className={cn(CONTROL, 'h-11 px-1.5! md:h-9')}>
            {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        ) : multiline ? (
          <textarea {...control} rows={3} onChange={(event) => setDraft(event.target.value)} className={cn(CONTROL, 'w-full border-line! bg-surface! py-2 leading-normal')} />
        ) : (
          <input {...control} type={type} {...(type === 'date' && { min: FIRST_BIRTHDAY, max: today() })} autoComplete="off" onChange={(event) => setDraft(event.target.value)} className={cn(CONTROL, 'h-11 md:h-9')} />
        )}
        {action}
      </div>
      {error && <p id={`${id}-error`} role="alert" className={cn('mt-1 text-label text-risk', !multiline && 'pl-[130px]')}>{error}</p>}
    </div>
  )
}
