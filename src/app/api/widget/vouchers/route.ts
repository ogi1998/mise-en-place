import { after, NextRequest, NextResponse } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherOrderSchema } from '@/schemas/guest/voucher-order'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { isOffered, voucherOffer } from '@/lib/voucher-settings'
import { getVoucherSettings } from '@/services/vouchers'
import { orderVoucher } from '@/services/manager/vouchers/queries'
import { notifyVoucherOrdered } from '@/lib/messages/notify'

export async function POST(req: NextRequest) {
  const parsed = voucherOrderSchema.safeParse(await req.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid order data' }, { status: 400 })
  }
  const { restaurant_id, language: requestedLanguage, ...order } = parsed.data

  // Server-only client: guests never read or write `vouchers` directly.
  const supabase = createAdminSupabaseClient()

  // The restaurant must exist and be active before we create anything for it.
  const { data: restaurant } = await supabase
    .from('restaurants')
    .select('vouchers_enabled, available_languages')
    .eq('id', restaurant_id)
    .eq('is_active', true)
    .maybeSingle()
  if (!restaurant) {
    return NextResponse.json({ error: 'Restaurant not found' }, { status: 404 })
  }
  if (!restaurant.vouchers_enabled) {
    return NextResponse.json({ error: 'Online ordering is off' }, { status: 403 })
  }

  // Only what the page offers, at the limits that count now.
  const settings = await getVoucherSettings(restaurant_id)
  if (!settings) return NextResponse.json({ error: 'Failed to create voucher' }, { status: 500 })
  if (!isOffered(voucherOffer(settings), order)) return NextResponse.json({ error: 'Not on offer' }, { status: 409 })

  const language = pickLanguage(enabledLanguages(restaurant.available_languages), requestedLanguage)

  const voucher = await orderVoucher(supabase, restaurant_id, {
    ...order,
    wines: null,
    language,
  })

  if (!voucher) {
    return NextResponse.json({ error: 'Failed to create voucher' }, { status: 500 })
  }

  after(() => notifyVoucherOrdered(voucher.id))

  return NextResponse.json({ voucher })
}
