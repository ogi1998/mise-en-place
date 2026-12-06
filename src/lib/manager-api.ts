import 'server-only'
import { NextResponse } from 'next/server'
import { isModuleEnabled, type ModuleKey } from '@/lib/modules'
import { createSupabaseServerClient } from '@/lib/supabase-server'

type ManagerContext = {
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>
  restaurantId: string
}

type Result = ({ response: null } & ManagerContext) | { response: NextResponse }

/**
 * Login + module check for manager API routes. Answers with JSON instead of requireRestaurant()'s redirect,
 * which fetch() would treat as a successful save.
 *
 *   const manager = await getApiManager('guests')
 *   if (manager.response) return manager.response
 *   const { supabase, restaurantId } = manager
 */
export async function getApiManager(module: ModuleKey): Promise<Result> {
  const supabase = await createSupabaseServerClient()
  const unauthorized = { response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return unauthorized

  const { data: profile } = await supabase
    .from('profiles')
    .select('restaurant_id')
    .eq('id', user.id)
    .single()
  const restaurantId = profile?.restaurant_id
  if (!restaurantId) return unauthorized

  if (!isModuleEnabled({ id: restaurantId }, module)) {
    return { response: NextResponse.json({ error: 'Not found' }, { status: 404 }) }
  }

  return { response: null, supabase, restaurantId }
}
