import { minutesOfDay } from '@/lib/dates'

export function formatBookingNumber(n: number) {
  return `#${String(n).padStart(4, '0')}`
}

export function getGreeting() {
  const hour = Math.floor(minutesOfDay() / 60)
  if (hour < 12) return 'morning'
  if (hour < 17) return 'afternoon'
  return 'evening'
}
