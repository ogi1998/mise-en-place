import type { ComponentProps } from 'react'
import { cn } from './cn'

const VARIANTS = {
  primary: 'bg-primary text-on-primary shadow-raised hover:opacity-90',
  secondary: 'border border-line bg-surface text-ink hover:bg-control',
  ghost: 'text-muted hover:bg-hover hover:text-ink',
  danger: 'bg-risk-bg text-risk hover:opacity-90',
}

const SIZES = {
  md: 'h-9 px-3 text-ui',
  /** Phones and guest pages */
  lg: 'h-11 px-4 text-title',
}

type Props = ComponentProps<'button'> & {
  variant?: keyof typeof VARIANTS
  size?: keyof typeof SIZES
}

export default function Button({ variant = 'secondary', size = 'md', type = 'button', className, ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-field font-medium whitespace-nowrap transition-[background-color,opacity,color]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        'disabled:cursor-default disabled:opacity-45',
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  )
}
