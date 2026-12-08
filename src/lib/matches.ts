const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/ß/g, 'ss')
const national = (phone: string) => phone.replace(/\D/g, '').replace(/^(00)?386|^00|^0/, '')

/**
 * The search field of a list. Every word must be found somewhere in the texts, accents don't matter; or the whole query is
 * part of the phone number, in any notation.
 */
export function matchesQuery(query: string, texts: (string | null)[], phone: string | null): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const text = fold(texts.filter(Boolean).join(' '))
  if (words.every((word) => text.includes(word))) return true
  const digits = national(query)
  return /^[+\d ()/.-]+$/.test(query.trim()) && digits.length >= 3 && national(phone ?? '').includes(digits)
}
