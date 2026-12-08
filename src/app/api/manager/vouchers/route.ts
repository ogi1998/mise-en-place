import { after, NextRequest, NextResponse } from 'next/server'
import { issueDocuments } from '@/lib/documents/render'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherRow, voucherSchema } from '@/schemas/manager/vouchers'
import { orderVoucher } from '@/services/manager/vouchers/queries'

/** Staff add an order. It waits for the payment like one from the website; nobody gets an email. */
export async function POST(request: NextRequest) {
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })

  const voucher = await orderVoucher(createAdminSupabaseClient(), manager.restaurantId, voucherRow(parsed.data))
  if (voucher) after(() => issueDocuments(voucher.id))
  return voucher ? NextResponse.json(voucher) : NextResponse.json({ error: 'Not saved. Please try again.' }, { status: 500 })
}
