import { NextRequest, NextResponse } from 'next/server'
import { draftResponse } from '@/lib/documents/render'
import { today } from '@/lib/dates'
import { getApiManager } from '@/lib/manager-api'
import { BUSINESS_COLUMNS } from '@/lib/payments/bank-transfer'
import { voucherDraftSchema } from '@/schemas/manager/voucher-draft'
import { draftCard, staffOffer } from '@/services/manager/vouchers/draft'
import { getVoucherSettings } from '@/services/vouchers/settings'

/** The PDF of a voucher staff are making, marked OSNUTEK. Nothing is saved. */
export async function POST(request: NextRequest) {
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherDraftSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Some of the details are not valid.' }, { status: 400 })

  const [{ data: restaurant, error }, settings] = await Promise.all([
    manager.supabase.from('restaurants').select(`slug, name, phone, email, vat_id, ${BUSINESS_COLUMNS}` as const).eq('id', manager.restaurantId).single(),
    getVoucherSettings(manager.restaurantId),
  ])
  if (!restaurant || !settings) {
    console.error('[voucher preview]', error?.message)
    return NextResponse.json({ error: 'The preview could not be made.' }, { status: 500 })
  }
  const { slug, ...seller } = restaurant
  return draftResponse(draftCard(parsed.data, staffOffer(settings), seller, today()), slug)
}
