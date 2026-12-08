import { after, NextRequest, NextResponse } from 'next/server'
import { issueDocuments } from '@/lib/documents/render'
import { today } from '@/lib/dates'
import { getApiManager } from '@/lib/manager-api'
import { sendVoucherMessage } from '@/lib/messages/notify'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherPrice } from '@/lib/voucher-settings'
import { issueVoucherSchema } from '@/schemas/manager/voucher-draft'
import { draftOrder, draftRow, missingParts, staffOffer } from '@/services/manager/vouchers/draft'
import { VOUCHER_COLUMNS, voucherErrorMessage } from '@/services/manager/vouchers/queries'
import { getVoucherSettings } from '@/services/vouchers/settings'

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/**
 * Issues a draft: an order that waits for the payment, a paid voucher or a gift. The database gives the number. Sending the
 * same draft again, after a lost connection or a second click, gives the voucher it already became, without new emails.
 */
export async function POST(request: NextRequest) {
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const { restaurantId } = manager
  const parsed = issueVoucherSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return refuse('Some of the details are not valid.', 400)
  const { request_id, draft, total_cents } = parsed.data

  const admin = createAdminSupabaseClient()
  const findIssued = () => admin.from('vouchers').select(VOUCHER_COLUMNS).eq('request_id', request_id).eq('restaurant_id', restaurantId).maybeSingle()
  const { data: issued, error: findError } = await findIssued()
  if (findError) return refuse(voucherErrorMessage(findError), 500)
  if (issued) return NextResponse.json(issued)

  const settings = await getVoucherSettings(restaurantId)
  if (!settings) return refuse('Not issued. Please try again.', 500)
  const offer = staffOffer(settings)
  const missing = missingParts(draft, offer, today())
  if (missing.length) return refuse(`This draft still needs: ${missing.join(', ')}.`, 400)
  if (!draft.is_gift && voucherPrice(offer, draftOrder(draft)).total !== total_cents) return refuse('The prices in your settings have changed. Reload the page to see the new total, then issue it.', 409)

  const { data, error } = await admin.from('vouchers').insert({ ...draftRow(draft, offer), restaurant_id: restaurantId, request_id }).select(VOUCHER_COLUMNS).single()
  if (error) {
    // Two clicks at the same moment: the other one was first.
    if (error.code === '23505') {
      const { data: other } = await findIssued()
      if (other) return NextResponse.json(other)
    }
    return refuse(voucherErrorMessage(error), error.code === 'P0001' ? 409 : 500)
  }

  const { error: draftError } = await admin.from('voucher_drafts').delete().eq('id', request_id).eq('restaurant_id', restaurantId)
  if (draftError) console.error('[issue voucher] draft not deleted', draftError.message)

  after(async () => {
    const sendEmails = async () => {
      if (draft.is_gift) return
      const result = draft.mail_buyer ? await sendVoucherMessage(data.id, 'guest') : null
      if (draft.mail_owner) await sendVoucherMessage(data.id, 'owner', result === null || result === 'sent')
    }
    await Promise.all([issueDocuments(data.id), sendEmails()])
  })
  return NextResponse.json(data)
}
