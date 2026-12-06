import type { ComponentProps } from 'react'
import { cn } from './cn'

type Props = Omit<ComponentProps<'button'>, 'aria-label'> & {
  /** Read by screen readers and shown as the tooltip. */
  label: string
}

export default function IconButton({ label, type = 'button', className, ...props }: Props) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-control text-muted transition-colors hover:bg-hover hover:text-ink',
        'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-default disabled:opacity-30',
        className,
      )}
      {...props}
    />
  )
}
