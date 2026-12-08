import type { Courses, Delivery, Glasses, VoucherOffer, VoucherOrder } from '@/lib/voucher-settings'

/** The guest's answers so far. */
export type VoucherChoice = {
  kind: 'menu' | 'value' | null
  courses: Courses | null
  guests: number
  /** In cents */
  value: number
  /** Courses and guests, or the amount, are settled. */
  kindDone: boolean
  /** 0 = no wine, null = not answered */
  glasses: Glasses | 0 | null
  wineGuests: number
  nights: number
  stayDone: boolean
  delivery: Delivery | null
}

/** What is chosen so far as an order, with nothing added where the guest hasn't answered; null before a voucher is chosen. */
export function orderOf(choice: VoucherChoice): VoucherOrder | null {
  const delivery = choice.delivery ?? 'digital'
  if (choice.kind === 'value') return { kind: 'value', value_cents: choice.value, delivery }
  if (choice.kind !== 'menu' || !choice.courses) return null
  const glasses = choice.glasses ?? 0
  return { kind: 'menu', courses: choice.courses, guests: choice.guests, glasses, wine_guests: glasses ? choice.wineGuests : 0, nights: choice.nights, delivery }
}

/** A hundred euros when that is possible, otherwise the lowest value. */
export function startValue({ value_min_cents: min, value_max_cents: max, value_step_cents: step }: VoucherOffer) {
  return 10_000 >= min && 10_000 <= max && (10_000 - min) % step === 0 ? 10_000 : min
}
