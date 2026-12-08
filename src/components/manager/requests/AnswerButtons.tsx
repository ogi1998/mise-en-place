'use client'

import { useState } from 'react'
import Button from '@/components/ui/Button'
import type { BookingChanges } from '@/hooks/manager/bookings/useBookingChanges'
import type { BookingRequest } from '@/services/manager/bookings/types'

type Props = { request: BookingRequest; act: BookingChanges['act'] }

/** Confirm answers at once; Decline is final, so it asks with a second click. Both email the guest. */
export default function AnswerButtons({ request, act }: Props) {
  const [asks, setAsks] = useState(false)
  const [busy, setBusy] = useState<'confirm' | 'decline' | null>(null)

  async function answer(action: 'confirm' | 'decline') {
    setBusy(action)
    await act(request, action)
    setBusy(null)
    setAsks(false)
  }

  return (
    <div className="flex shrink-0 gap-2">
      <Button variant="primary" disabled={!!busy} onClick={() => answer('confirm')}>{busy === 'confirm' ? 'Confirming …' : 'Confirm'}</Button>
      <Button variant={asks ? 'danger' : 'secondary'} disabled={!!busy} onClick={() => (asks ? answer('decline') : setAsks(true))} onBlur={() => setAsks(false)}>
        {busy === 'decline' ? 'Declining …' : asks ? 'Yes, decline' : 'Decline'}
      </Button>
    </div>
  )
}
