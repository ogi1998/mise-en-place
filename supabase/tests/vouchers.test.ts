import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { voucherActions, voucherStatusAfter, type VoucherStatus } from '@/lib/vouchers'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER = id(11)
const STATUSES: VoucherStatus[] = ['awaiting_payment', 'paid', 'gift', 'redeemed', 'void']
type Row = { id: string; code: string; order_number: string | null; voucher_number: string | null; status: VoucherStatus; is_gift: boolean; paid_on: string | null; until: string | null; amount: string | null; issued_at: Date | null }

let database: Awaited<ReturnType<typeof migratedDatabase>>
const FIELDS = `id, code, order_number, voucher_number, status, is_gift, paid_on::text, amount, issued_at, (expires_at AT TIME ZONE 'Europe/Ljubljana')::date::text AS until`
const one = async (sql: string) => (await database.db.query<Row>(sql)).rows[0]
const add = (status = 'awaiting_payment', extra: Record<string, string> = {}, restaurant = A) =>
  one(`INSERT INTO public.vouchers (restaurant_id, type, amount, buyer_name, buyer_email, status${Object.keys(extra).map((key) => `, ${key}`).join('')})
    VALUES ('${restaurant}', 'value', 100, 'Ana', 'ana@x.si', '${status}'${Object.values(extra).map((value) => `, '${value}'`).join('')}) RETURNING ${FIELDS}`)
const set = (voucher: Row, changes: string) => one(`UPDATE public.vouchers SET ${changes} WHERE id = '${voucher.id}' RETURNING ${FIELDS}`)
const pay = (voucher: Row, on?: string) => set(voucher, `status = 'paid'${on ? `, paid_on = '${on}'` : ''}`)

async function voucherWith(status: VoucherStatus) {
  if (status === 'gift' || status === 'awaiting_payment' || status === 'paid') return add(status)
  return set(await add('paid'), `status = '${status}'`)
}

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER}', 'a@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER}', '${A}', 'manager', 'a@x.si') ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
  `)
}, 60_000)
beforeEach(() => database.db.exec(`DELETE FROM public.vouchers; DELETE FROM public.number_series; INSERT INTO public.number_series VALUES ('${A}', 'voucher', 2020, 10)`))

describe('numbers', () => {
  it('an order gets its number at once, the voucher only when paid', async () => {
    const year = new Intl.DateTimeFormat('en', { timeZone: 'Europe/Ljubljana', year: 'numeric' }).format(new Date())
    const [first, second] = [await add(), await add()]
    expect([first, second]).toMatchObject([{ order_number: `PR-${year}-01`, voucher_number: null, code: `PR-${year}-01` }, { order_number: `PR-${year}-02`, voucher_number: null }])
    expect(await pay(second)).toMatchObject({ order_number: `PR-${year}-02`, voucher_number: `DM-${year}-01`, code: `DM-${year}-01` })
    expect(await add('paid')).toMatchObject({ order_number: null, voucher_number: `DM-${year}-02` })
  })

  it('cancelled and deleted orders use up their order number, never a voucher number', async () => {
    await set(await add(), `status = 'void'`)
    await one(`DELETE FROM public.vouchers WHERE id = '${(await add()).id}'`)
    expect((await add()).order_number).toMatch(/-03$/)
    expect((await add('paid')).voucher_number).toMatch(/-01$/)
  })

  it('the voucher number has the year of the payment', async () => {
    expect((await pay(await add(), '2021-12-31')).voucher_number).toBe('DM-2021-01')
    expect((await pay(await add(), '2022-01-01')).voucher_number).toBe('DM-2022-01')
    expect((await pay(await add(), '2020-06-01')).voucher_number).toBe('DM-2020-11')
    await expect(add('paid', { paid_on: '2099-01-01' })).rejects.toThrow('voucher_paid_in_future')
  })

  it('gifts take the last voucher number with a letter, at most 26, and never one twice', async () => {
    const gift = await add('gift')
    expect(gift).toMatchObject({ order_number: null, voucher_number: 'DM-2020-10A', is_gift: true, paid_on: null })
    await database.db.exec(`DELETE FROM public.vouchers WHERE id = '${gift.id}'`)
    expect((await add('gift')).voucher_number).toBe('DM-2020-10B')
    expect((await pay(await add(), '2020-05-05')).voucher_number).toBe('DM-2020-11')
    expect((await add('gift')).voucher_number).toBe('DM-2020-11A')
    for (let i = 0; i < 25; i++) await add('gift')
    await expect(add('gift')).rejects.toThrow('voucher_no_letter_left')
    await expect(add('gift', {}, B)).rejects.toThrow('voucher_no_number_yet')
  })

  it('nobody can choose or change them', async () => {
    const voucher = await add('paid', { voucher_number: 'DM-1', issued_at: '2000-01-01' })
    expect(voucher.voucher_number).not.toBe('DM-1')
    expect(await set(voucher, `voucher_number = 'X', order_number = 'Y', is_gift = true, expires_at = NULL, paid_on = '2001-01-01'`)).toEqual(voucher)
  })
})

describe('statuses', () => {
  it.each(STATUSES)('from %s the database allows exactly what the app offers', async (from) => {
    const offered = voucherActions(from).map(voucherStatusAfter)
    for (const to of STATUSES.filter((status) => status !== from)) {
      const change = set(await voucherWith(from), `status = '${to}'`)
      if (offered.includes(to)) expect((await change).status, `${from} → ${to}`).toBe(to)
      else await expect(change, `${from} → ${to}`).rejects.toThrow('voucher_status_not_allowed')
    }
  })

  it('what was paid for stays, names can be corrected', async () => {
    const order = await set(await add(), 'amount = 150')
    expect(order.amount).toBe('150')
    const paid = await pay(order)
    await expect(set(paid, 'amount = 500')).rejects.toThrow('voucher_is_fixed')
    expect(await set(paid, `buyer_name = 'Ana Kos'`)).toMatchObject({ amount: '150' })
  })
})

it.each([['2024-08-31', '2025-02-28'], ['2023-08-31', '2024-02-29'], ['2025-01-15', '2025-07-15']])('paid on %s, valid through %s', async (on, until) => {
  expect((await add('paid', { paid_on: on })).until).toBe(until)
})

it('the browser can only read', async () => {
  const voucher = await add()
  expect(await database.as('authenticated', MANAGER, 'SELECT id FROM public.vouchers')).toEqual([{ id: voucher.id }])
  for (const sql of [`UPDATE public.vouchers SET status = 'paid'`, 'DELETE FROM public.vouchers', `INSERT INTO public.vouchers (restaurant_id, type, buyer_name, buyer_email) VALUES ('${A}', 'value', 'x', 'x')`]) {
    await expect(database.as('authenticated', MANAGER, sql)).rejects.toThrow('permission denied')
  }
  await expect(database.as('anon', null, 'SELECT id FROM public.vouchers')).rejects.toThrow('permission denied')
})

it('vouchers from before keep their number and date', async () => {
  const name = readdirSync(new URL('../migrations/', import.meta.url)).find((file) => file.endsWith('_voucher_numbers.sql'))!
  const migration = readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n')
  const db = new PGlite()
  // Only the part that changes the rows.
  await db.exec(`CREATE TABLE public.vouchers (restaurant_id uuid, code text NOT NULL, status text NOT NULL DEFAULT 'pending', issued_at timestamptz, created_at timestamptz DEFAULT now(), expires_at timestamptz);
    INSERT INTO public.vouchers VALUES ('${A}', '#001-2026', 'pending', NULL, '2026-05-26', NULL), ('${A}', '#002-2026', 'active', '2026-05-26 22:30Z', '2026-05-26', '2026-11-26'),
      ('${A}', '#003-2026', 'redeemed', '2026-05-26', '2026-05-26', '2026-11-26'), ('${A}', '#004-2026', 'expired', '2026-01-02', '2026-01-01', '2026-07-02')`)
  await db.exec(migration.slice(0, migration.indexOf('-- The last voucher number plus a letter.')))
  expect((await db.query(`SELECT code, order_number, voucher_number, status, paid_on::text FROM public.vouchers ORDER BY code`)).rows).toEqual([
    { code: '#001-2026', order_number: '#001-2026', voucher_number: null, status: 'awaiting_payment', paid_on: null },
    { code: '#002-2026', order_number: '#002-2026', voucher_number: '#002-2026', status: 'paid', paid_on: '2026-05-27' },
    { code: '#003-2026', order_number: '#003-2026', voucher_number: '#003-2026', status: 'redeemed', paid_on: '2026-05-26' },
    { code: '#004-2026', order_number: '#004-2026', voucher_number: '#004-2026', status: 'paid', paid_on: '2026-01-02' },
  ])
}, 30_000)
