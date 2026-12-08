import type { NextRequest } from 'next/server'
import { documentResponse, type StoredVoucher } from '@/lib/documents/render'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { isVoucherToken, ticketState } from '@/services/guest/vouchers/ticket'
import { DOCUMENT_COLUMNS, DOCUMENTS } from '@/services/vouchers/documents'

/** A paper of the guest's private link, for as long as the link works. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ token: string; document: string }> }) {
  const { token, document } = await params
  const notFound = () => new Response('Not found', { status: 404 })
  const kind = DOCUMENTS.find((name) => document === `${name}.pdf`)
  if (!kind || !isVoucherToken(token)) return notFound()

  const { data, error } = await createAdminSupabaseClient()
    .from('vouchers').select(`id, restaurant_id, ${DOCUMENT_COLUMNS}, expires_at, voided_at, erased_at` as const).eq('access_token', token).maybeSingle()
  if (error) console.error('[voucher document]', error.message)
  const state = data && ticketState(data, new Date())
  if (!state || state === 'expired') return notFound()
  return await documentResponse(kind, data as unknown as StoredVoucher) ?? notFound()
}
