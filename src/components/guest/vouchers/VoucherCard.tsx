import { Gift } from 'lucide-react'

/** A drawn voucher that follows what the guest chooses. The real artwork comes with the documents (#71). */
export default function VoucherCard({ restaurantName, title, what, details }: { restaurantName: string; title: string; what: string | null; details: string | null }) {
  return (
    <div aria-hidden className="theme-dark relative flex aspect-[1.7] flex-col gap-2 overflow-hidden rounded-[22px] border border-gold/40 bg-panel p-6 text-ink shadow-raised">
      <Gift size={26} strokeWidth={1.5} className="absolute top-5 right-5 text-gold" />
      <p className="pr-12 text-title font-semibold tracking-[0.14em] break-words uppercase">{restaurantName}</p>
      <p className="text-title tracking-[0.1em] text-quiet uppercase">{title}</p>
      <p className="mt-auto font-display text-[30px] leading-[1.05] font-semibold text-balance break-words uppercase">{what}</p>
      <p className="min-h-6 text-title text-muted">{details}</p>
    </div>
  )
}
