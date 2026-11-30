import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { getWidgetUser } from '@/lib/widget-auth'
import { getGuestByAuthUserId } from '@/services/widget/queries'

// Returns the signed-in guest's own record (for pre-filling the form).
// Only ever looks up by the verified auth user id, so a guest can only read themselves.
export async function GET(req: NextRequest) {
  const user = await getWidgetUser(req)
  if (!user) return NextResponse.json({ guest: null })

  const supabase = createAdminSupabaseClient()
  const guest = await getGuestByAuthUserId(supabase, user.id)
  return NextResponse.json({ guest })
}
