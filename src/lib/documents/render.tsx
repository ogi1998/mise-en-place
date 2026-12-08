import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { readDocument, readyDocuments, saveDocument } from '@/services/vouchers/document-files'
import { DOCUMENT_COLUMNS, documentFileName, voucherDocument, type DocumentKind, type DocumentVoucher, type VoucherDocument } from '@/services/vouchers/documents'
import VoucherPaper from './VoucherPaper'

type Stored = DocumentVoucher & { id: string; restaurant_id: string }

async function openPaper(kind: DocumentKind, voucher: Stored, paper: VoucherDocument) {
  return await readDocument(voucher, kind, paper.state)
    ?? await saveDocument(voucher, kind, paper.state, new Uint8Array(await renderToBuffer(<VoucherPaper paper={paper} />)))
}

/**
 * Makes and stores the papers right after an order or a payment, so they show that day's details. Call it inside after().
 * When it fails nothing is lost: the paper is made when someone opens it.
 */
export async function issueDocuments(voucherId: string) {
  try {
    const { data, error } = await createAdminSupabaseClient().from('vouchers').select(`id, restaurant_id, ${DOCUMENT_COLUMNS}` as const).eq('id', voucherId).single()
    if (error) throw new Error(error.message)
    const voucher = data as unknown as Stored
    for (const kind of readyDocuments(voucher)) {
      const paper = voucherDocument(kind, voucher)
      if (paper) await openPaper(kind, voucher, paper)
    }
  } catch (problem) {
    console.error('[issueDocuments]', voucherId, problem)
  }
}

/** The answer of a route that opens a paper; null when there is none (yet). The caller checks who may see it. */
export async function documentResponse(kind: DocumentKind, voucher: Stored): Promise<Response | null> {
  const paper = voucherDocument(kind, voucher)
  if (!paper) return null
  return new Response(await openPaper(kind, voucher, paper), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `inline; filename="${documentFileName(kind, paper)}"`,
      // Personal data: no copies on the way, not in search engines, and the address isn't passed on.
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'no-referrer',
    },
  })
}

export type { Stored as StoredVoucher }
