import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherOrderSchema } from '@/schemas/guest/voucher-order'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS, voucherItem } from '@/lib/i18n/vouchers'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { formatReference } from '@/lib/payments/upn-qr'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import { createVoucher } from '@/services/manager/vouchers/queries'
import { sendVoucherOrderConfirmation } from '@/lib/resend'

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
    .select(`name, currency, vouchers_enabled, available_languages, ${BUSINESS_COLUMNS}` as const)
    .eq('id', restaurant_id)
    .eq('is_active', true)
    .maybeSingle()
  if (!restaurant) {
    return NextResponse.json({ error: 'Restaurant not found' }, { status: 404 })
  }
  if (!restaurant.vouchers_enabled) {
    return NextResponse.json({ error: 'Online ordering is off' }, { status: 403 })
  }

  const language = pickLanguage(enabledLanguages(restaurant.available_languages), requestedLanguage)

  const { data: voucher, error } = await createVoucher(supabase, restaurant_id, {
    ...order,
    wines: null,
    language,
  })

  if (error || !voucher) {
    // Log the real DB error on the server; never send it to the browser.
    console.error('[widget/vouchers] createVoucher failed:', error)
    return NextResponse.json({ error: 'Failed to create voucher' }, { status: 500 })
  }

  try {
    const r = restaurant
    await sendVoucherOrderConfirmation({
      to: order.buyer_email,
      buyerName: order.buyer_name,
      restaurantName: r?.name ?? '',
      code: voucher.code,
      language,
      item: voucherItem(voucher, r.currency ?? 'EUR', language),
      delivery: VOUCHER_TEXTS[language].deliveries[voucher.delivery_type].label,
      payee: getPayee(r),
      reference: formatReference(voucherPayment(voucher, r.currency ?? 'EUR').reference),
      currency: r?.currency ?? 'EUR',
      amount: order.amount,
    })
  } catch (e) {
    console.error('Voucher order confirmation email failed:', e)
  }

  return NextResponse.json({ voucher })
}
