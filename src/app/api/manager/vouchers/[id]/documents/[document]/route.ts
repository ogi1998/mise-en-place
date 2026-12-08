import type { NextRequest } from 'next/server'
import { z } from 'zod'
import { documentResponse, type StoredVoucher } from '@/lib/documents/render'
import { getApiManager } from '@/lib/manager-api'
import { DOCUMENTS, STORED_COLUMNS } from '@/services/vouchers/documents'

/** The same papers for staff, also after the guest's link has ended, and a preview of the voucher before the payment. */
export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string; document: string }> }) {
  const { id, document } = await params
  const manager = await getApiManager('vouchers')
  if (manager.response) return manager.response
  const notFound = () => new Response('This document does not exist.', { status: 404 })
  const kind = DOCUMENTS.find((name) => document === `${name}.pdf`)
  if (!kind || !z.guid().safeParse(id).success) return notFound()

  const { data, error } = await manager.supabase.from('vouchers').select(STORED_COLUMNS).eq('id', id).eq('restaurant_id', manager.restaurantId).maybeSingle()
  if (error) console.error('[manager voucher document]', error.message)
  return data ? await documentResponse(kind, data as unknown as StoredVoucher, { forStaff: true }) ?? notFound() : notFound()
}
