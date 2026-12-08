import { after, NextRequest, NextResponse } from 'next/server'
import { enabledLanguages, pickLanguage } from '@/lib/i18n/languages'
import { notifyVoucherOrdered } from '@/lib/messages/notify'
import { isModuleEnabled } from '@/lib/modules'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { refusedPart, voucherOffer, voucherPrice } from '@/lib/voucher-settings'
import { endWidgetLogin, getWidgetUser } from '@/lib/widget-auth'
import { voucherOrderSchema } from '@/schemas/guest/voucher-order'
import { voucherPath } from '@/services/guest/vouchers/ticket'
import { getVoucherSettings } from '@/services/vouchers'

const failed = (status = 500) => NextResponse.json({ error: 'Order failed' }, { status })

/**
 * A guest orders a voucher and pays by bank transfer. Needs a login (email code or Google), good for one order.
 * 201 { path }: the guest's private link · 200 the same, when this request was already saved · 401 sign in again ·
 * 403 closed · 409 { reason, offer }: what is no longer possible, with what is on offer now
 */
export async function POST(request: NextRequest) {
  const parsed = voucherOrderSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return failed(400)
  const order = parsed.data
  const supabase = createAdminSupabaseClient()

  // Before the login, which has ended with the first one. Only the page that made this number knows it.
  const findSaved = async () => {
    const { data } = await supabase.from('vouchers').select('access_token, language').eq('request_id', order.request_id).eq('restaurant_id', order.restaurant_id).maybeSingle()
    return data && NextResponse.json({ path: `${voucherPath(data.access_token)}?lang=${data.language}` })
  }
  const saved = await findSaved()
  if (saved) return saved

  const user = await getWidgetUser(request)
  if (!user) return failed(401)

  const [{ data: restaurant }, settings] = await Promise.all([
    supabase.from('restaurants').select(`vouchers_enabled, available_languages, ${BUSINESS_COLUMNS}` as const).eq('id', order.restaurant_id).eq('is_active', true).maybeSingle(),
    getVoucherSettings(order.restaurant_id),
  ])
  if (!settings) return failed()
  if (!restaurant?.vouchers_enabled || !getPayee(restaurant) || !isModuleEnabled({ id: order.restaurant_id }, 'vouchers')) return failed(403)

  const offer = voucherOffer(settings)
  const reason = refusedPart(offer, order)
  const price = voucherPrice(offer, order)
  if (reason || price.total !== order.total_cents) return NextResponse.json({ reason: reason ?? 'price', offer }, { status: 409 })

  const { data, error } = await supabase
    .from('vouchers')
    .insert({
      restaurant_id: order.restaurant_id,
      request_id: order.request_id,
      status: 'awaiting_payment',
      ...(order.kind === 'value'
        ? { type: 'value', amount: order.value_cents / 100 }
        : {
            type: 'experience_menu', courses: order.courses, guests: order.guests, nights: order.nights,
            wines: order.glasses || null, wine_guests: order.glasses ? order.wine_guests : null,
          }),
      delivery_type: order.delivery,
      delivery_address: order.address,
      price_cents: price.total,
      price_parts: price.parts,
      buyer_name: `${order.first_name} ${order.last_name}`,
      buyer_email: user.email,
      consent_at: new Date().toISOString(),
      newsletter: order.newsletter,
      language: pickLanguage(enabledLanguages(restaurant.available_languages), order.language),
    })
    .select('id, access_token, language')
    .single()
  // The same request twice at the same moment.
  if (error?.code === '23505') return await findSaved() ?? failed()
  if (error) {
    console.error('[widget/vouchers]', error)
    return failed()
  }

  await endWidgetLogin(request)
  after(() => notifyVoucherOrdered(data.id))
  return NextResponse.json({ path: `${voucherPath(data.access_token)}?lang=${data.language}` }, { status: 201 })
}
