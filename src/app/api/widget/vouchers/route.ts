import { NextRequest, NextResponse } from 'next/server'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { VOUCHER_TEXTS, voucherItem } from '@/lib/i18n/vouchers'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { formatReference } from '@/lib/payments/upn-qr'
import { voucherPayment } from '@/services/manager/vouchers/payment'
import { createVoucher } from '@/services/manager/vouchers/queries'
import { sendVoucherOrderConfirmation } from '@/lib/resend'

export async function POST(req: NextRequest) {
  const body = await req.json()
  const {
    restaurant_id,
    type,
    amount,
    courses,
    wine_guests,
    hotel_addon,
    delivery_type,
    delivery_address,
    buyer_name,
    buyer_email,
    buyer_phone,
    recipient_name,
    dedication,
    language: requestedLanguage,
  } = body

  if (!restaurant_id || !type || !buyer_name || !buyer_email || !delivery_type) {
    return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
  }

  // Server-only client: guests never read or write `vouchers` directly.
  const supabase = createAdminSupabaseClient()

  // The restaurant must exist and be active before we create anything for it.
  const { data: restaurant } = await supabase
    .from('restaurants')
    .select(`name, currency, available_languages, ${BUSINESS_COLUMNS}` as const)
    .eq('id', restaurant_id)
    .eq('is_active', true)
    .maybeSingle()
  if (!restaurant) {
    return NextResponse.json({ error: 'Restaurant not found' }, { status: 404 })
  }

  const language = pickLanguage(enabledLanguages(restaurant.available_languages), requestedLanguage)

  const { data: voucher, error } = await createVoucher(supabase, restaurant_id, {
    type,
    amount: amount ?? null,
    courses: courses ?? null,
    wines: null,
    wine_guests: wine_guests ?? null,
    hotel_addon: hotel_addon ?? false,
    delivery_type,
    delivery_address: delivery_address ?? null,
    buyer_name,
    buyer_email,
    buyer_phone: buyer_phone ?? null,
    recipient_name: recipient_name ?? null,
    dedication: dedication ?? null,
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
      to: buyer_email,
      buyerName: buyer_name,
      restaurantName: r?.name ?? '',
      code: voucher.code,
      language,
      item: voucherItem(voucher, r.currency ?? 'EUR', language),
      delivery: VOUCHER_TEXTS[language].deliveries[voucher.delivery_type].label,
      payee: getPayee(r),
      reference: formatReference(voucherPayment(voucher, r.currency ?? 'EUR').reference),
      currency: r?.currency ?? 'EUR',
      amount: type === 'value' ? amount ?? null : null,
    })
  } catch (e) {
    console.error('Voucher order confirmation email failed:', e)
  }

  return NextResponse.json({ voucher })
}
