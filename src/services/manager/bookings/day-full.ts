import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { DAY_FULL } from '@/lib/bookings'
import { plural } from '@/lib/plural'
import { getDayGuests } from '@/services/bookings/guest-limit'
import type { Database } from '@/types/supabase'

/** The warning before "Add anyway". */
export async function dayFullResponse(supabase: SupabaseClient<Database>, restaurantId: string, date: string, partySize: number) {
  const day = await getDayGuests(supabase, restaurantId, date)
  const error = day
    ? `With this booking there would be ${plural(day.guests + partySize, 'guest')} on this day. The limit is ${day.limit}.`
    : 'This booking goes over the guest limit of this day.'
  return NextResponse.json({ error, code: DAY_FULL }, { status: 409 })
}
