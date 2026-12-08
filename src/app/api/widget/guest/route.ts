import { NextRequest, NextResponse } from 'next/server'
import { getWidgetUser } from '@/lib/widget-auth'
import { getGuest } from '@/services/guest/table/guests'

/** The signed-in guest's own details, to fill in the form. Found by the verified login, so guests read only themselves. */
export async function GET(req: NextRequest) {
  const user = await getWidgetUser(req)
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  return NextResponse.json({ guest: await getGuest(user.id) })
}
