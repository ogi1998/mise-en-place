import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherDraftSchema } from '@/schemas/manager/voucher-draft'

type Context = { params: Promise<{ id: string }> }

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })
const FAILED = 'Not saved. Please try again.'

/** Saves a draft while staff type. The page makes the id; the first save makes the row. */
export async function PUT(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherDraftSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) return refuse('Some of the details are not valid.', 400)
  const { restaurantId } = manager
  const admin = createAdminSupabaseClient()

  const { data, error } = await admin.from('voucher_drafts').update({ draft: parsed.data, updated_at: new Date().toISOString() }).eq('id', id).eq('restaurant_id', restaurantId).select('id').maybeSingle()
  if (error) return failed(error)
  if (data) return NextResponse.json(data)

  // Issued from another tab: it must not come back as a draft.
  const { count, error: issuedError } = await admin.from('vouchers').select('id', { count: 'exact', head: true }).eq('request_id', id)
  if (issuedError) return failed(issuedError)
  if (count) return refuse('This voucher is already issued.', 409)

  // An id that belongs to another restaurant fails here, because it is taken.
  const { error: insertError } = await admin.from('voucher_drafts').insert({ id, restaurant_id: restaurantId, draft: parsed.data })
  return insertError ? failed(insertError) : NextResponse.json({ id })
}

export async function DELETE(_: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  if (!z.guid().safeParse(id).success) return refuse(FAILED, 400)
  const { error } = await createAdminSupabaseClient().from('voucher_drafts').delete().eq('id', id).eq('restaurant_id', manager.restaurantId)
  return error ? failed(error) : NextResponse.json({ id })
}

function failed(error: { message: string }) {
  console.error('[voucher drafts]', error.message)
  return refuse(FAILED, 500)
}
