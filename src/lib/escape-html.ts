const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

/**
 * Makes a value safe to put inside HTML (email templates).
 * `<a href="x">` becomes `&lt;a href=&quot;x&quot;&gt;`, which shows as plain text.
 * Use it on every interpolated value, not only ones you think are user-typed.
 */
export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  return String(value).replace(/[&<>"']/g, ch => HTML_ESCAPES[ch])
}
