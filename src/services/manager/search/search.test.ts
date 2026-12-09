import { describe, expect, it } from 'vitest'
import { readOpenLink } from '@/lib/open-link'
import { resultPath } from './types'

const ID = '00000000-0000-4000-8000-000000000001'
const read = (path: string) => readOpenLink(Promise.resolve(Object.fromEntries(new URL(path, 'http://x').searchParams)))

describe('search results', () => {
  it.each([
    ['guest', null, '/guests'],
    ['event', null, '/events'],
    ['signup', 'held', '/events'],
    ['voucher', 'expired', '/vouchers'],
    ['booking', 'confirmed', '/timetable'],
    ['booking', 'cancelled', '/timetable'],
    ['booking', 'no_show', '/timetable'],
  ] as const)('%s %s opens %s', async (kind, status, page) => {
    const path = resultPath({ kind, status, id: ID, on_date: '2026-12-09' }, 1)
    expect(path.split('?')[0]).toBe(page)
    expect(await read(path)).toMatchObject({ openId: ID, date: kind === 'booking' ? '2026-12-09' : null })
  })

  it('opens the same record again on a second click', async () => {
    const result = { kind: 'guest', status: null, id: ID, on_date: null } as const
    expect((await read(resultPath(result, 1))).key).not.toBe((await read(resultPath(result, 2))).key)
  })

  it('ignores broken links', async () => {
    expect(await read('/guests?open=x&date=2026-99-99')).toMatchObject({ openId: null, date: null })
    expect(await readOpenLink(Promise.resolve({ open: [ID, ID], date: ['a'] }))).toMatchObject({ openId: null, date: null })
  })
})
