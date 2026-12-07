import { cn } from '@/components/ui/cn'
import { dayFill } from '@/lib/bookings'

const BAR = { ok: 'bg-ok-edge', wait: 'bg-wait-edge', risk: 'bg-risk' }

/** How full a day is: "38 of 60 guests", or "64 of 60 guests · 4 over the max". */
export default function GuestMeter({ guests, limit }: { guests: number; limit: number }) {
  const { tone, over } = dayFill(guests, limit)
  return (
    <div className="ml-auto flex items-center gap-2.5">
      <p className="text-label whitespace-nowrap text-muted tabular-nums">
        <span className="font-semibold text-ink">{guests}</span> of {limit} guests
        {over > 0 && <span className="font-semibold text-risk"> · {over} over the max</span>}
      </p>
      <span aria-hidden className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-control sm:block">
        <span className={cn('block h-full rounded-full', BAR[tone])} style={{ width: `${limit ? Math.min(100, (guests / limit) * 100) : 100}%` }} />
      </span>
    </div>
  )
}
