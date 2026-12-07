/**
 * Links that open one record on a page: /guests?open=<id>&at=<time>. `at` makes every click a new link, so choosing
 * the same record again opens it again. The page gives `key` to its shell, which then starts fresh with `openId`.
 */
export type OpenLinkParams = Promise<Record<string, string | string[] | undefined>>

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/

export function openPath(page: string, id: string, at: number, date?: string | null): string {
  return `${page}?${new URLSearchParams({ ...(date && { date }), open: id, at: String(at) })}`
}

export async function readOpenLink(searchParams: OpenLinkParams) {
  const { open, at, date } = await searchParams
  const openId = typeof open === 'string' && ID.test(open) ? open : null
  const openDate = typeof date === 'string' && DATE.test(date) && !Number.isNaN(Date.parse(date)) ? date : null
  return { openId, date: openDate, key: [openDate, openId, openId && at].join() }
}
