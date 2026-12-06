import qrcodegen from 'nayuki-qr-code-generator'
import { formatDate } from '@/lib/dates'
import type { Payee } from './bank-transfer'

/**
 * UPN QR, as defined by the Bank Association of Slovenia in "Technical standard UPN QR", chapter 5:
 * https://www.zbs-giz.si/wp-content/uploads/2021/10/EN_Tehnicni_standard_UPN_QR.pdf
 */
export type UpnPayment = {
  payee: Payee
  /** In cents, so there is no rounding. 0 leaves the amount open: the payer types it (used for the test QR in Settings). */
  amountCents: number
  /** Shown on the bank statement; cut to 42 characters. */
  purpose: string
  /** Model and number together: 'SI00012-2026'. Make it with si00Reference(). */
  reference: string
  payer?: { name?: string; street?: string; postalCity?: string }
  /** 'YYYY-MM-DD' */
  dueDate?: string
}

/** 'SI00' reference from a document number: '#012-2026' → 'SI00012-2026'. Digits and up to two hyphens. */
export function si00Reference(number: string): string {
  const reference = number.replace(/[^\d-]/g, '').replace(/^-+|-+$/g, '')
  if (!/^\d{1,12}(-\d{1,12}){0,2}$/.test(reference) || reference.length > 22) {
    throw new Error(`Can't make an SI00 reference from "${number}"`)
  }
  return `SI00${reference}`
}

/** 'SI00012-2026' → 'SI00 012-2026' */
export function formatReference(reference: string): string {
  return `${reference.slice(0, 4)} ${reference.slice(4)}`
}

// ISO 8859-2 (Central European) is the only character set the standard allows.
const ISO_8859_2 = new Map(
  Array.from(new TextDecoder('iso-8859-2').decode(Uint8Array.from({ length: 256 }, (_, byte) => byte)), (char, byte) => [char, byte]),
)

/** One line of text in ISO 8859-2. Other letters lose their accent (ñ → n); what is left over is dropped. */
function cleanText(value: string | undefined, maxLength: number): string {
  const text = (value ?? '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”„]/g, '"').replace(/\s+/g, ' ')
  return Array.from(text.normalize('NFC'))
    .map((char) => (ISO_8859_2.has(char) ? char : char.normalize('NFD').charAt(0)))
    .filter((char) => ISO_8859_2.has(char) && char >= ' ')
    .join('')
    .trim()
    .slice(0, maxLength)
    .trim()
}

/** The text inside the QR code: 19 fields, their total length, each ending with a line feed. */
export function upnQrText({ payee, amountCents, purpose, reference, payer, dueDate }: UpnPayment): string {
  if (!Number.isInteger(amountCents) || amountCents < 0 || amountCents > 99_999_999_999) {
    throw new Error(`Invalid UPN amount: ${amountCents}`)
  }
  const fields = [
    'UPNQR',
    '', // payer's IBAN
    '', // deposit
    '', // withdrawal
    '', // payer's reference
    cleanText(payer?.name, 33),
    cleanText(payer?.street, 33),
    cleanText(payer?.postalCity, 33),
    String(amountCents).padStart(11, '0'),
    '', // payment date
    '', // urgent
    payee.purposeCode,
    cleanText(purpose, 42),
    dueDate ? formatDate(dueDate, 'en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replaceAll('/', '.') : '',
    payee.iban,
    reference,
    cleanText(payee.name, 33),
    cleanText(payee.street, 33),
    cleanText(payee.postalCity, 33),
  ]
  const text = fields.map((field) => `${field}\n`).join('')
  return `${text}${String(text.length).padStart(3, '0')}\n`
}

/** The QR code as rows of dark (true) and light modules, without the white border. Always version 15 (77 × 77). */
export function upnQrModules(payment: UpnPayment): boolean[][] {
  const { QrCode, QrSegment } = qrcodegen
  const bytes = Array.from(upnQrText(payment), (char) => ISO_8859_2.get(char)!)
  const qr = QrCode.encodeSegments(
    [QrSegment.makeEci(4), QrSegment.makeBytes(bytes)], // ECI 4 = ISO 8859-2
    QrCode.Ecc.MEDIUM,
    15,
    15,
    -1,
    false,
  )
  return Array.from({ length: qr.size }, (_, y) => Array.from({ length: qr.size }, (_, x) => qr.getModule(x, y)))
}
