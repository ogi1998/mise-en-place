type Booking = { guests: { first_name: string; last_name: string } | null; erased_at?: string | null }

/** Who a booking is for, on staff screens. An erased guest's booking has no guest either, but was no walk-in. */
export function bookingGuestName({ guests, erased_at }: Booking): string {
  if (guests) return `${guests.first_name} ${guests.last_name}`
  return erased_at ? 'Erased guest' : 'Walk-in'
}
