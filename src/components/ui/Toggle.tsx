'use client'

import { cn } from './cn'

type Props = {
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
  /** Needed when no visible <label> names the switch. */
  label?: string
}

export default function Toggle({ checked, onChange, disabled, label }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        // The ::after makes the tap area 44px high without changing the layout.
        'relative inline-flex h-[22px] w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 after:absolute after:-inset-x-1 after:-inset-y-[11px]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-not-allowed disabled:opacity-40',
        checked ? 'bg-ok-edge' : 'bg-line-strong',
      )}
    >
      <span
        className={cn(
          'pointer-events-none size-4 rounded-full bg-white shadow-sm transition-transform duration-150 ease-out',
          checked ? 'translate-x-[17px]' : 'translate-x-[3px]',
        )}
      />
    </button>
  )
}
