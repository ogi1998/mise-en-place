'use client'

import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import HeaderActions from '@/components/manager/layout/HeaderActions'
import Button from '@/components/ui/Button'
import type { KnownGuest } from '@/services/manager/timetable/draft'

/** The guest a new booking starts with, handed to the Timetable in this tab only: never in the address, which ends up in the history. */
const GUEST_KEY = 'mep-new-booking-guest'
export const NEW_BOOKING_PATH = '/timetable?new=1'

/** Opens the Timetable with the form for a new booking (#76), filled with the guest when there is one. */
export function useNewReservation() {
  const router = useRouter()
  return (guest?: KnownGuest) => {
    try {
      if (guest) sessionStorage.setItem(GUEST_KEY, JSON.stringify(guest))
      else sessionStorage.removeItem(GUEST_KEY)
    } catch {
      // Private mode: the form starts empty.
    }
    router.push(NEW_BOOKING_PATH)
  }
}

/** The guest handed over by useNewReservation(), once. */
export function takeNewReservationGuest(): KnownGuest | null {
  try {
    const saved = sessionStorage.getItem(GUEST_KEY)
    sessionStorage.removeItem(GUEST_KEY)
    const guest = saved ? JSON.parse(saved) : null
    return guest && typeof guest.name === 'string'
      ? { name: guest.name, email: typeof guest.email === 'string' ? guest.email : null, phone: typeof guest.phone === 'string' ? guest.phone : null, language: typeof guest.language === 'string' ? guest.language : null }
      : null
  } catch {
    return null
  }
}

/** "New reservation" in the page header, e.g. on Home. */
export function NewReservationAction() {
  const start = useNewReservation()
  return (
    <HeaderActions>
      <Button variant="primary" onClick={() => start()}><Plus size={16} aria-hidden /> New reservation</Button>
    </HeaderActions>
  )
}
