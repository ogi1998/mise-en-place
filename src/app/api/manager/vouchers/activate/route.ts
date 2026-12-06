import { after, NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { addMonths, dateOf, dayEnd } from '@/lib/dates'
import { getApiManager } from '@/lib/manager-api'
import { notifyVoucherPaid } from '@/lib/messages/notify'

const bodySchema = z.object({ id: z.guid() }).strict()

export async function POST(req: NextRequest) {
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const { supabase, restaurantId } = manager

  const parsed = bodySchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid voucher id' }, { status: 400 })

  const issuedAt = new Date()
  // Valid through the whole last day.
  const expiresAt = dayEnd(addMonths(dateOf(issuedAt), 6))

  // Only an unpaid voucher: a second click must not send the email again or move the expiry date.
  const { data: voucher, error } = await supabase
    .from('vouchers')
    .update({
      status: 'active',
      issued_at: issuedAt.toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .eq('id', parsed.data.id)
    .eq('restaurant_id', restaurantId)
    .eq('status', 'pending')
    .select('id, status, issued_at, expires_at')
    .maybeSingle()

  if (error) {
    console.error('[vouchers/activate]', error)
    return NextResponse.json({ error: 'Failed to activate' }, { status: 500 })
  }
  if (!voucher) return NextResponse.json({ error: 'No unpaid voucher with this id' }, { status: 409 })

  after(() => notifyVoucherPaid(voucher.id))

  return NextResponse.json({ voucher })
}
