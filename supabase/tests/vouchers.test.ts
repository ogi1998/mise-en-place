import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { NOT_PAID } from '@/lib/bookings'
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
beforeEach(() => database.db.exec(`DELETE FROM public.vouchers; DELETE FROM public.number_series; DELETE FROM public.voucher_settings; INSERT INTO public.number_series VALUES ('${A}', 'voucher', 2020, 10)`))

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
    await database.db.exec(`INSERT INTO public.number_series VALUES ('${B}', 'voucher', 2020, 0)`)
    await expect(add('gift', {}, B)).rejects.toThrow('voucher_no_number_yet')
  })

  it('nobody can choose or change them', async () => {
    const voucher = await add('paid', { voucher_number: 'DM-1', issued_at: '2000-01-01' })
    expect(voucher.voucher_number).not.toBe('DM-1')
    expect(await set(voucher, `voucher_number = 'X', order_number = 'Y', is_gift = true, expires_at = NULL, paid_on = '2001-01-01'`)).toEqual(voucher)
  })
})

describe('the first number', () => {
  const year = new Date().toLocaleDateString('en', { timeZone: 'Europe/Ljubljana', year: 'numeric' })
  const save = (first: number | null, settings = {}, enabled = true) => database.db.query('SELECT public.save_voucher_settings($1, $2, $3, $4)', [B, enabled, JSON.stringify(settings), first])
  const numbers = async () => (await database.db.query<{ n: { next: string | null; first_number: number | null; can_change: boolean } }>(`SELECT public.voucher_numbers('${B}') AS n`)).rows[0].n

  it('nothing is issued before it is set, but orders come in', async () => {
    const order = await add('awaiting_payment', {}, B)
    expect(await numbers()).toEqual({ next: null, first_number: null, can_change: true })
    for (const change of [() => pay(order), () => add('paid', {}, B), () => add('gift', {}, B)]) await expect(change()).rejects.toThrow('voucher_first_number_missing')
    await save(36)
    expect((await pay(order)).voucher_number).toBe(`DM-${year}-36`)
  })

  it('can be corrected until the first voucher, never afterwards', async () => {
    await save(36)
    await save(40)
    expect(await numbers()).toEqual({ next: `DM-${year}-40`, first_number: 40, can_change: true })
    await set(await add('awaiting_payment', {}, B), `status = 'void'`) // takes no voucher number
    await save(41)
    await add('paid', {}, B)
    expect(await numbers()).toEqual({ next: `DM-${year}-42`, first_number: 41, can_change: false })
    for (const first of [1, 42, 50]) await expect(save(first)).rejects.toThrow('voucher_numbers_in_use')
    await save(41, { order_days: 7 })
    await save(null, { order_days: 8 })
    expect((await numbers()).next).toBe(`DM-${year}-42`)
  })

  it('a gift already uses it', async () => {
    await save(36)
    expect((await add('gift', {}, B)).voucher_number).toBe(`DM-${year}-35A`)
    await expect(save(37)).rejects.toThrow('voucher_numbers_in_use')
  })

  it('no payments from years before the app', async () => {
    await save(1)
    await expect(add('paid', { paid_on: `${Number(year) - 1}-12-31` }, B)).rejects.toThrow('voucher_paid_before_start')
    expect((await add('paid', {}, B)).voucher_number).toBe(`DM-${year}-01`)
  })

  it('settings are saved together, and only those', async () => {
    await save(5, { menu_5_cents: 7000, practice: false, first_number: 99, restaurant_id: A, pairings: { 5: [], 7: [3], 9: [7] } }, false)
    const { rows } = await database.db.query('SELECT menu_5_cents, menu_7_cents, first_number, pairings, restaurant_id FROM public.voucher_settings')
    expect(rows).toEqual([{ menu_5_cents: 7000, menu_7_cents: 8500, first_number: 5, pairings: { 5: [], 7: [3], 9: [7] }, restaurant_id: B }])
    expect((await database.db.query(`SELECT vouchers_enabled AS on FROM public.restaurants WHERE id = '${B}'`)).rows).toEqual([{ on: false }])
    await expect(save(5, { order_days: 20 })).rejects.toThrow()
  })

  it('practice mode has its own numbers and changes nothing real', async () => {
    const before = await add('awaiting_payment', {}, B)
    await save(36, { practice: true })
    const sample = await add('awaiting_payment', {}, B)
    expect(sample.order_number).toBe(`VZOREC-PR-${year}-01`)
    expect((await pay(sample)).voucher_number).toBe(`VZOREC-${year}-01`)
    expect((await add('gift', {}, B)).voucher_number).toBe(`VZOREC-${year}-01A`)
    expect(await numbers()).toMatchObject({ next: `DM-${year}-36`, can_change: true })
    // An order from before stays real; one from practice stays a sample.
    const open = await add('awaiting_payment', {}, B)
    expect((await pay(before)).voucher_number).toBe(`DM-${year}-36`)
    await save(null, { practice: false })
    expect((await pay(open)).voucher_number).toBe(`VZOREC-${year}-02`)
    expect((await add('awaiting_payment', {}, B)).order_number).toBe(`PR-${year}-02`)
  })

  it('managers read only their own settings and change none', async () => {
    await save(1)
    await database.db.query('SELECT public.save_voucher_settings($1, true, $2, 1)', [A, '{}']).catch(() => {}) // A has numbers already
    await database.db.exec(`INSERT INTO public.voucher_settings (restaurant_id) VALUES ('${A}') ON CONFLICT DO NOTHING`)
    expect(await database.as('authenticated', MANAGER, 'SELECT restaurant_id FROM public.voucher_settings')).toEqual([{ restaurant_id: A }])
    for (const sql of ['UPDATE public.voucher_settings SET practice = true', `SELECT public.save_voucher_settings('${A}', true, '{}', 1)`, `SELECT public.voucher_numbers('${A}')`]) {
      await expect(database.as('authenticated', MANAGER, sql)).rejects.toThrow('permission denied')
    }
    await expect(database.as('anon', null, 'SELECT * FROM public.voucher_settings')).rejects.toThrow('permission denied')
  })
})

describe('an order', () => {
  const day = (days: number) => database.db.query<{ d: string }>(`SELECT ((now() AT TIME ZONE 'Europe/Ljubljana')::date + ${days})::text AS d`).then(({ rows }) => rows[0].d)
  const payUntil = async (voucher: Row) => (await database.db.query<{ d: string | null }>(`SELECT pay_until::text AS d FROM public.vouchers WHERE id = '${voucher.id}'`)).rows[0].d

  it('can be paid for as many days as the settings say, also when they change later', async () => {
    const first = await add()
    expect(await payUntil(first)).toBe(await day(14))
    await database.db.exec(`INSERT INTO public.voucher_settings (restaurant_id, order_days) VALUES ('${A}', 7)`)
    expect(await payUntil(await add())).toBe(await day(7))
    await set(first, `pay_until = '2099-01-01'`)
    expect(await payUntil(first)).toBe(await day(14))
    expect(await payUntil(await add('paid'))).toBeNull()
  })

  it('keeps the business details of the day for its documents', async () => {
    const saved = async (voucher: Row) => (await database.db.query<{ seller: { business_name: string }; receipt: { title: string; seller: { business_name: string } } | null }>(`SELECT seller, receipt FROM public.vouchers WHERE id = '${voucher.id}'`)).rows[0]
    const rename = (name: string) => database.db.exec(`UPDATE public.restaurants SET business_name = '${name}' WHERE id = '${A}'`)
    await rename('Old d.o.o.')
    const order = await add()
    expect(await saved(order)).toMatchObject({ seller: { business_name: 'Old d.o.o.' }, receipt: null })
    await rename('New d.o.o.')
    await database.db.exec(`INSERT INTO public.voucher_settings (restaurant_id, receipt_title) VALUES ('${A}', 'predracun')`)
    await pay(order)
    await rename('Newest d.o.o.')
    await set(order, `seller = '{}', receipt = NULL, buyer_name = 'Ana Kos'`)
    expect(await saved(order)).toMatchObject({ seller: { business_name: 'Old d.o.o.' }, receipt: { title: 'predracun', seller: { business_name: 'New d.o.o.' } } })
    expect((await saved(await add('gift'))).receipt).toBeNull()
  })

  it('exists once per request, and has its own private link', async () => {
    await add('awaiting_payment', { request_id: id(99) })
    await expect(add('awaiting_payment', { request_id: id(99) })).rejects.toThrow('request_id')
    await add()
    const { rows } = await database.db.query<{ access_token: string }>('SELECT access_token FROM public.vouchers')
    expect(new Set(rows.map((row) => row.access_token)).size).toBe(2)
    expect(rows[0].access_token).toMatch(/^[0-9a-f]{64}$/)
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
    for (const change of ['amount = 500', 'price_cents = 1', 'guests = 4', 'nights = 3']) await expect(set(paid, change)).rejects.toThrow('voucher_is_fixed')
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

it('orders nobody paid cancel themselves after their last day, others stay', async () => {
  const until = async (voucher: Row, days: string) => {
    // The trigger keeps the day as it was when ordered.
    await database.db.exec(`ALTER TABLE public.vouchers DISABLE TRIGGER guard_voucher; UPDATE public.vouchers SET pay_until = ${days} WHERE id = '${voucher.id}'; ALTER TABLE public.vouchers ENABLE TRIGGER guard_voucher`)
    return voucher
  }
  const today = `(now() AT TIME ZONE 'Europe/Ljubljana')::date`
  const late = await until(await add(), `${today} - 1`), lastDay = await until(await add(), today), old = await until(await add(), 'NULL'), paid = await until(await pay(await add()), `${today} - 1`)
  await database.db.exec('SELECT public.expire_unpaid_vouchers()')
  const now = async ({ id }: Row) => (await database.db.query(`SELECT status, void_reason, voided_at IS NOT NULL AS voided, expiry_handled_at, voucher_number FROM public.vouchers WHERE id = '${id}'`)).rows[0]
  expect(await now(late)).toEqual({ status: 'void', void_reason: NOT_PAID, voided: true, expiry_handled_at: null, voucher_number: null })
  for (const voucher of [lastDay, old]) expect(await now(voucher)).toMatchObject({ status: 'awaiting_payment' })
  expect(await now(paid)).toMatchObject({ status: 'paid' })
  await expect(database.as('authenticated', MANAGER, 'SELECT public.expire_unpaid_vouchers()')).rejects.toThrow('permission denied')
})
