import { after, NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { issueDocuments } from '@/lib/documents/render'
import { getApiManager } from '@/lib/manager-api'
import { notifyVoucherPaid } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { VOUCHER_STATUSES, voucherActions, voucherStatusAfter } from '@/lib/vouchers'
import { voucherActionSchema } from '@/schemas/manager/vouchers'
import { VOUCHER_CHANGED, VOUCHER_COLUMNS, voucherErrorMessage } from '@/services/manager/vouchers/queries'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/**
 * Mark paid, redeem or cancel. Paying gives the voucher number and the date it is valid until, makes the papers and emails
 * the buyer; the others send nothing.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherActionSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) return refuse('Some of the details are not valid.', 400)
  const { action, paid_on, note, reason } = parsed.data

  // Only from a status that allows it, in one step: a second click can't take another number or send the email again.
  const { data, error } = await createAdminSupabaseClient()
    .from('vouchers')
    .update({
      status: voucherStatusAfter(action),
      ...(action === 'mark_paid' && paid_on && { paid_on }),
      ...(action === 'mark_paid' && note && { paid_note: note }),
      // Handled: the emails about unpaid orders are only for those the job cancelled, whatever reason staff write.
      ...(action === 'void' && { void_reason: reason || null, expiry_handled_at: new Date().toISOString() }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('restaurant_id', manager.restaurantId)
    .in('status', VOUCHER_STATUSES.filter((status) => voucherActions(status).includes(action)))
    .select(VOUCHER_COLUMNS)
    .maybeSingle()
  if (error) return refuse(voucherErrorMessage(error), error.code === 'P0001' ? 409 : 500)
  if (!data) return refuse(VOUCHER_CHANGED, 409)

  if (action === 'mark_paid') after(() => Promise.all([issueDocuments(id), notifyVoucherPaid(id)]))
  return NextResponse.json(data)
}
