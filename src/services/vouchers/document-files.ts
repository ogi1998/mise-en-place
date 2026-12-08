import 'server-only'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { DOCUMENTS, voucherDocuments, type DocumentKind, type DocumentState, type DocumentVoucher } from './documents'

/**
 * The issued PDFs, in a private bucket: <restaurant>/<voucher>/<paper>-<state>.pdf. A paper is written once and never again,
 * so a new template or a corrected name doesn't change what was issued. Only what staff correct is made anew: an open
 * pro-forma, and the voucher itself.
 */
const bucket = () => createAdminSupabaseClient().storage.from('voucher-documents')

type Place = { id: string; restaurant_id: string }
const folder = ({ id, restaurant_id }: Place) => `${restaurant_id}/${id}`
const filePath = (place: Place, kind: DocumentKind, state: DocumentState) => `${folder(place)}/${kind}-${state}.pdf`

export async function readDocument(place: Place, kind: DocumentKind, state: DocumentState): Promise<Uint8Array<ArrayBuffer> | null> {
  const { data } = await bucket().download(filePath(place, kind, state))
  return data && new Uint8Array(await data.arrayBuffer())
}

/** Returns what is stored: when someone else was first, theirs. A problem with the storage doesn't keep anyone from their PDF. */
export async function saveDocument(place: Place, kind: DocumentKind, state: DocumentState, pdf: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const { error } = await bucket().upload(filePath(place, kind, state), pdf, { contentType: 'application/pdf', upsert: false })
  if (!error) return pdf
  const first = await readDocument(place, kind, state)
  if (!first) console.error('[saveDocument]', error.message)
  return first ?? pdf
}

async function remove(place: Place, keeps: (name: string) => boolean) {
  const { data, error } = await bucket().list(folder(place))
  const paths = (data ?? []).filter(({ name }) => !keeps(name)).map(({ name }) => `${folder(place)}/${name}`)
  const problem = error ?? (paths.length ? (await bucket().remove(paths)).error : null)
  if (problem) console.error('[remove voucher documents]', problem.message)
  return !problem
}

/** The voucher was deleted. */
export const deleteDocuments = (place: Place) => remove(place, () => false)

/** Staff corrected the details: before the payment the pro-forma is made again, after it the voucher. Never a receipt. */
export const renewDocument = (place: Place & { status: string }) => {
  const old = place.status === 'awaiting_payment' ? 'predracun-open.pdf' : 'bon-ready.pdf'
  return remove(place, (name) => name !== old)
}

/** The guest was erased. Receipts must be kept as they were issued. */
export const keepOnlyReceipts = (place: Place) => remove(place, (name) => name.endsWith('-paid.pdf'))

/** The papers that can be opened now. */
export const readyDocuments = (voucher: DocumentVoucher) => {
  const all = voucherDocuments(voucher)
  return DOCUMENTS.filter((kind) => all[kind] && all[kind] !== 'later')
}
