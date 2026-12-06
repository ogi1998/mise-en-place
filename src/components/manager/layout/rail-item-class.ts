import { cn } from '@/components/ui/cn'

/** Shared by everything in the rail: 44px icon, or icon + label when the menu is open (desktop only). */
export function railItemClass(expanded: boolean, active = false) {
  return cn(
    'flex h-10 w-11 shrink-0 cursor-pointer items-center justify-center gap-3 rounded-control text-ui font-medium whitespace-nowrap transition-colors',
    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
    expanded && 'md:w-full md:justify-start md:px-3',
    active ? 'bg-selected text-ink' : 'text-muted hover:bg-hover',
  )
}
