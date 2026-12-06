import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getAvailableSlots } from '@/services/widget/availability'

const querySchema = z.object({
  date: z.iso.date(),
  serviceAreaId: z.guid(),
  restaurantId: z.guid(),
  partySize: z.coerce.number().int().min(1).max(500).default(2),
})

export async function GET(req: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(req.nextUrl.searchParams))
  if (!query.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })

  return NextResponse.json(await getAvailableSlots(createAdminSupabaseClient(), query.data))
}
