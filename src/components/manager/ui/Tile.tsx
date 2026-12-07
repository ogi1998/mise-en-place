import type { ReactNode } from 'react'
import Link from 'next/link'
import { ChevronRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/components/ui/cn'

type TileProps = { title: string; icon: LucideIcon; link: { href: string; label: string }; children: ReactNode }

/** A block on Home: what it is about, a link to the whole list, and its content. */
export function Tile({ title, icon: Icon, link, children }: TileProps) {
  return (
    <section aria-label={title} className="flex min-w-0 flex-col gap-3.5 rounded-card bg-surface p-[18px]">
      <div className="flex min-h-7 items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-title font-semibold tracking-tight text-ink">
          <Icon size={18} className="shrink-0 text-muted" aria-hidden />
          {title}
        </h2>
        <Link href={link.href} className="flex min-h-7 items-center gap-1 rounded-chip text-ui whitespace-nowrap text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent">
          {link.label} <ChevronRight size={14} aria-hidden />
        </Link>
      </div>
      {children}
    </section>
  )
}

type RowProps = { href: string; when: ReactNode; name: string; detail: string; chip: ReactNode }

export function TileRow({ href, when, name, detail, chip }: RowProps) {
  return (
    <Link
      href={href}
      className="grid min-h-12 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 border-t border-line py-1.5 text-ui transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
    >
      <span className="min-w-12 text-muted tabular-nums">{when}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{name}</span>
        <span className="block truncate text-label text-muted tabular-nums">{detail}</span>
      </span>
      {chip}
    </Link>
  )
}

/** One number with its name, as a small card. */
export function Figure({ label, value, unit, note }: { label: string; value: ReactNode; unit?: string; note?: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-card bg-surface px-[18px] py-4">
      <p className="text-label text-muted">{label}</p>
      <p className="text-[28px] leading-none font-semibold tracking-tight text-ink tabular-nums">
        {value} {unit && <span className="text-sm font-medium tracking-normal text-quiet">{unit}</span>}
      </p>
      {note && <p className="truncate text-label text-quiet tabular-nums" title={note}>{note}</p>}
    </div>
  )
}

/** How full something is. Only decoration: the numbers are always written next to it. */
export function Meter({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <span aria-hidden className={cn('block h-1.5 overflow-hidden rounded-full bg-control', className)}>
      <span
        className={cn('block h-full rounded-full', value >= max ? 'bg-ok-edge' : 'bg-ink')}
        style={{ width: `${Math.min(100, (value / Math.max(max, 1)) * 100)}%` }}
      />
    </span>
  )
}
