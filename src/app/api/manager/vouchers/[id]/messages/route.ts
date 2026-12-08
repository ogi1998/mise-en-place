import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { sendVoucherMessage } from '@/lib/messages/notify'
import { voucherMessages } from '@/lib/vouchers'
import { voucherMessageSchema } from '@/schemas/manager/vouchers'
import { VOUCHER_CHANGED } from '@/services/manager/vouchers/queries'

const refuse = (error: string, status: number, code?: string) => NextResponse.json({ error, code }, { status })

/** Staff send the email that fits the voucher now: the order with payment details, or once it is paid, that it is ready. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherMessageSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) return refuse('Some of the details are not valid.', 400)
  const { to, again } = parsed.data

  const { data: voucher, error } = await manager.supabase
    .from('vouchers')
    .select('status, is_gift, buyer_email, erased_at, restaurants(email)')
    .eq('id', id)
    .eq('restaurant_id', manager.restaurantId)
    .maybeSingle()
  if (error) console.error('[voucher messages]', error)
  if (!voucher) return refuse(VOUCHER_CHANGED, error ? 500 : 404)
  const type = voucherMessages(voucher.status)?.[to]
  if (!type || voucher.is_gift || voucher.erased_at || !voucher.buyer_email) return refuse('There is no email to send for this voucher.', 409)
  if (to === 'owner' && !voucher.restaurants?.email) return refuse('Add your email address in Settings › General first.', 409)

  if (!again) {
    const { count, error: logError } = await manager.supabase.from('messages').select('id', { count: 'exact', head: true }).eq('voucher_id', id).eq('type', type).in('status', ['sent', 'sending'])
    if (logError) return refuse('Not sent. Please try again.', 500)
    if (count) return refuse('This email already went out.', 409, 'already_sent')
  }
  return NextResponse.json({ result: await sendVoucherMessage(id, to) })
}
