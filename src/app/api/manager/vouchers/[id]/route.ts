import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getApiManager } from '@/lib/manager-api'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { canEditVoucher, DELETABLE, VOUCHER_STATUSES } from '@/lib/vouchers'
import { toLanguage } from '@/lib/i18n/languages'
import { voucherContactSchema } from '@/schemas/manager/vouchers'
import { draftText } from '@/services/manager/vouchers/draft'
import { ticketState, voucherPath } from '@/services/guest/vouchers/ticket'
import { deleteDocuments, renewDocument } from '@/services/vouchers/document-files'
import { VOUCHER_CHANGED, VOUCHER_COLUMNS, voucherErrorMessage } from '@/services/manager/vouchers/queries'

type Context = { params: Promise<{ id: string }> }

const refuse = (error: string, status: number) => NextResponse.json({ error }, { status })

/** For the details panel: the emails so far and the buyer's private link, which is in no list. */
export async function GET(_: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  if (!z.guid().safeParse(id).success) return refuse(VOUCHER_CHANGED, 404)

  const { data, error } = await manager.supabase
    .from('vouchers')
    .select('status, expires_at, voided_at, erased_at, access_token, language, messages(id, audience, type, status, created_at)')
    .eq('id', id)
    .eq('restaurant_id', manager.restaurantId)
    .order('created_at', { referencedTable: 'messages', ascending: false })
    .maybeSingle()
  if (error) console.error('[voucher details]', error)
  if (!data) return refuse(VOUCHER_CHANGED, error ? 500 : 404)
  const link = ticketState(data, new Date())
  return NextResponse.json(
    { messages: data.messages, guest_path: link && link !== 'expired' ? `${voucherPath(data.access_token)}?lang=${data.language}` : null },
    { headers: { 'cache-control': 'private, no-store' } },
  )
}

/** Corrects names, address and texts. */
export async function PUT(request: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const parsed = voucherContactSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.guid().safeParse(id).success) return refuse('Some of the details are not valid.', 400)
  const { name, email, phone, gift_for, note, lines, address } = parsed.data

  const admin = createAdminSupabaseClient()
  const { data: current, error: findError } = await admin.from('vouchers').select('is_gift, buyer_email, delivery_type, language').eq('id', id).eq('restaurant_id', manager.restaurantId).maybeSingle()
  if (findError) return refuse(voucherErrorMessage(findError), 500)
  if (!current) return refuse(VOUCHER_CHANGED, 404)
  if (!current.is_gift && !name) return refuse('The buyer needs a name.', 400)
  // The old bookings and emails belong to it.
  if (current.buyer_email && !email) return refuse('The email can be corrected, but not removed.', 400)
  if (current.delivery_type === 'physical' && !current.is_gift && !address) return refuse('It goes by post, so it needs an address.', 400)

  const { data, error } = await admin
    .from('vouchers')
    .update({
      ...(!current.is_gift && { buyer_name: name, buyer_email: email.toLowerCase(), buyer_phone: phone || null }),
      ...(address && current.delivery_type === 'physical' && { delivery_address: { ...address, country: address.country || undefined } }),
      recipient_name: gift_for || null,
      buyer_note: note || null,
      dedication: draftText({ lines, language: toLanguage(current.language) }),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('restaurant_id', manager.restaurantId)
    .in('status', VOUCHER_STATUSES.filter(canEditVoucher))
    .is('erased_at', null)
    .select(VOUCHER_COLUMNS)
    .maybeSingle()
  if (error) return refuse(voucherErrorMessage(error), error.code === 'P0001' ? 409 : 500)
  if (!data) return refuse(VOUCHER_CHANGED, 409)
  await renewDocument(data)
  return NextResponse.json(data)
}

/** Only unpaid orders, gifts and samples. Their number is never used again. */
export async function DELETE(_: NextRequest, { params }: Context) {
  const { id } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  if (!z.guid().safeParse(id).success) return refuse(VOUCHER_CHANGED, 404)

  const { data, error } = await createAdminSupabaseClient()
    .from('vouchers')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', manager.restaurantId)
    .or(`is_practice.eq.true,status.in.(${DELETABLE.join(',')})`)
    .select('id, restaurant_id')
    .maybeSingle()
  if (error) return refuse(voucherErrorMessage(error), 500)
  if (!data) return refuse(VOUCHER_CHANGED, 409)
  await deleteDocuments(data)
  return NextResponse.json({ id: data.id })
}
