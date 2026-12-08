import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { ONLINE_MAX_PARTY } from '@/lib/bookings'
import { getAvailability } from '@/services/guest/table/availability'

const querySchema = z.object({
  date: z.iso.date(),
  restaurantId: z.guid(),
  partySize: z.coerce.number().int().min(1).max(ONLINE_MAX_PARTY),
})

export async function GET(req: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!query.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  const { restaurantId, date, partySize } = query.data
  const availability = await getAvailability(restaurantId, date, partySize)
  return availability ? NextResponse.json(availability) : NextResponse.json({ error: 'Not available' }, { status: 500 })
}
