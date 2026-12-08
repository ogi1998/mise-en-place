'use client'

import { useEffect, useState } from 'react'
import { openAreas } from '@/lib/areas'
import { AREA_WISHES, AREA_WISH_LABELS, type AreaWish } from '@/lib/bookings'
import { supabase } from '@/lib/supabase'
import { getRooms } from '@/services/areas'

type Props = { restaurantId: string; value: AreaWish | null; onChange: (value: AreaWish | null) => void; className: string }

/** Inside only with a hall open, Terrace only with the terrace open. What the booking already has stays, also when it is closed now. */
export default function AreaWishSelect({ restaurantId, value, onChange, className }: Props) {
  const [before] = useState(value)
  const [open, setOpen] = useState<AreaWish[]>([])

  useEffect(() => {
    let isShown = true
    getRooms(supabase, restaurantId).then((rooms) => {
      if (isShown) setOpen(rooms ? openAreas(rooms) : [...AREA_WISHES])
    })
    return () => { isShown = false }
  }, [restaurantId])

  return (
    <select value={value ?? ''} onChange={(event) => onChange(AREA_WISHES.find((area) => area === event.target.value) ?? null)} className={className}>
      <option value="">No preference</option>
      {AREA_WISHES.filter((area) => area === before || open.includes(area)).map((area) => <option key={area} value={area}>{AREA_WISH_LABELS[area]}</option>)}
    </select>
  )
}
