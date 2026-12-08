import 'server-only'
import { renderToBuffer } from '@react-pdf/renderer'
import { appLink } from '@/lib/messages/content'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { voucherCard, type CardVoucher, type VoucherCard } from '@/services/vouchers/card'
import { readDocument, readyDocuments, saveDocument } from '@/services/vouchers/document-files'
import { documentFileName, STORED_COLUMNS, voucherDocument, type DocumentKind } from '@/services/vouchers/documents'
import VoucherCardPaper from './VoucherCardPaper'
import VoucherPaper from './VoucherPaper'

type Stored = CardVoucher & { id: string; restaurant_id: string; restaurants: { slug: string } | null }

const publicPage = ({ restaurants }: Stored) => (restaurants && appLink(`/r/${restaurants.slug}`, '')?.url) ?? null

/** What to print, where it is stored and its number; null when there is no such paper (yet). */
function preparePaper(kind: DocumentKind, voucher: Stored) {
  if (kind !== 'bon') {
    const paper = voucherDocument(kind, voucher)
    return paper && { state: paper.state, number: paper.number, page: <VoucherPaper paper={paper} /> }
  }
  const card = voucherCard(voucher)
  return card && { state: 'ready' as const, number: card.number, page: <VoucherCardPaper card={card} link={publicPage(voucher)} /> }
}

async function openPaper(kind: DocumentKind, voucher: Stored) {
  const paper = preparePaper(kind, voucher)
  if (!paper) return null
  const pdf = await readDocument(voucher, kind, paper.state)
    ?? await saveDocument(voucher, kind, paper.state, new Uint8Array(await renderToBuffer(paper.page)))
  return { pdf, number: paper.number }
}

/**
 * Makes and stores the papers right after an order or a payment, so they show that day's details. Call it inside after().
 * When it fails nothing is lost: the paper is made when someone opens it.
 */
export async function issueDocuments(voucherId: string) {
  try {
    const { data, error } = await createAdminSupabaseClient().from('vouchers').select(STORED_COLUMNS).eq('id', voucherId).single()
    if (error) throw new Error(error.message)
    const voucher = data as unknown as Stored
    for (const kind of readyDocuments(voucher)) await openPaper(kind, voucher)
  } catch (problem) {
    console.error('[issueDocuments]', voucherId, problem)
  }
}

/** The voucher of an unpaid order, for staff only: marked, and never stored. */
async function previewCard(voucher: Stored) {
  const card = voucherCard(voucher, true)
  return card && { pdf: new Uint8Array(await renderToBuffer(<VoucherCardPaper card={card} link={publicPage(voucher)} />)), number: card.number }
}

/**
 * The answer of a route that opens a paper; null when there is none (yet). The caller checks who may see it.
 * `forStaff`: the voucher also before the payment, as a preview.
 */
export async function documentResponse(kind: DocumentKind, voucher: Stored, { forStaff = false } = {}): Promise<Response | null> {
  const paper = await openPaper(kind, voucher) ?? (forStaff && kind === 'bon' ? await previewCard(voucher) : null)
  if (!paper) return null
  return pdfResponse(paper.pdf, documentFileName(kind, paper))
}

/** A voucher staff are making; nothing is stored. */
export async function draftResponse(card: VoucherCard, slug: string) {
  return pdfResponse(new Uint8Array(await renderToBuffer(<VoucherCardPaper card={card} link={appLink(`/r/${slug}`, '')?.url ?? null} />)), 'OSNUTEK.pdf')
}

function pdfResponse(pdf: Uint8Array<ArrayBuffer>, name: string) {
  return new Response(pdf, {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `inline; filename="${name}"`,
      // Personal data: no copies on the way, not in search engines, and the address isn't passed on.
      'cache-control': 'private, no-store',
      'x-robots-tag': 'noindex, nofollow',
      'referrer-policy': 'no-referrer',
    },
  })
}

export type { Stored as StoredVoucher }
