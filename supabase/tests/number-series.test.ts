import { readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'

// Runs the real migrations in an in-memory Postgres.
const migration = (name: string) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8')

const A = '00000000-0000-0000-0000-00000000000a'
const B = '00000000-0000-0000-0000-00000000000b'
const db = new PGlite()

async function take(series: string, at = '2026-06-15T12:00:00Z', restaurant = A) {
  const { rows } = await db.query<{ n: string }>('SELECT public.take_number($1, $2, $3) AS n', [restaurant, series, at])
  return rows[0].n
}

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.restaurants (id uuid PRIMARY KEY);
    INSERT INTO public.restaurants VALUES ('${A}'), ('${B}');
  `)
  await db.exec(migration('20261206182122_number_series.sql'))
}, 30_000)

beforeEach(async () => {
  await db.exec('TRUNCATE public.number_series')
})

describe('take_number', () => {
  it.each([
    ['booking', 'R-2026-0001', 'R-2026-0002'],
    ['signup', 'T-2026-0001', 'T-2026-0002'],
    ['voucher_order', 'PR-2026-01', 'PR-2026-02'],
    ['voucher', 'DM-2026-01', 'DM-2026-02'],
    ['receipt_draft', 'R-2026-01', 'R-2026-02'],
    ['proforma_draft', 'PR-R-2026-01', 'PR-R-2026-02'],
    ['voucher_practice', 'VZOREC-2026-01', 'VZOREC-2026-02'],
  ])('formats and counts %s', async (series, first, second) => {
    expect(await take(series)).toBe(first)
    expect(await take(series)).toBe(second)
  })

  it('does not cut numbers longer than the padding', async () => {
    await db.exec(`INSERT INTO public.number_series VALUES ('${A}', 'voucher', 2026, 99), ('${A}', 'booking', 2026, 9999)`)
    expect(await take('voucher')).toBe('DM-2026-100')
    expect(await take('booking')).toBe('R-2026-10000')
  })

  it('counts each restaurant on its own', async () => {
    await take('booking')
    expect(await take('booking', undefined, B)).toBe('R-2026-0001')
  })

  it('changes year at midnight in Ljubljana, not in UTC', async () => {
    expect(await take('voucher', '2026-12-31T22:30:00Z')).toBe('DM-2026-01') // 23:30 in Ljubljana
    expect(await take('voucher', '2026-12-31T23:30:00Z')).toBe('DM-2027-01') // 00:30 on 1 January
    expect(await take('voucher', '2026-12-31T22:45:00Z')).toBe('DM-2026-02')
  })

  it('leaves no gap when saving fails', async () => {
    await take('booking')
    await db.exec('BEGIN')
    expect(await take('booking')).toBe('R-2026-0002')
    await db.exec('ROLLBACK')
    expect(await take('booking')).toBe('R-2026-0002')
  })

  it('refuses an unknown series', async () => {
    await expect(take('typo')).rejects.toThrow('Unknown number series')
  })

  it.each(['anon', 'authenticated', 'service_role'])('cannot be used by %s', async (role) => {
    await db.exec(`SET ROLE ${role}`)
    try {
      await expect(take('booking')).rejects.toThrow('permission denied')
      await expect(db.query('SELECT * FROM public.number_series')).rejects.toThrow('permission denied')
    } finally {
      await db.exec('RESET ROLE')
    }
  })
})

describe('booking times migration', () => {
  it('keeps the time the guest picked, in winter and summer', async () => {
    await db.exec(`
      CREATE TABLE public.bookings (id integer, start_time timestamptz, end_time timestamptz);
      INSERT INTO public.bookings VALUES
        (1, '2026-12-01T14:30:00Z', '2026-12-01T17:00:00Z'),
        (2, '2026-05-26T14:30:00Z', '2026-05-26T17:00:00Z');
    `)
    await db.exec(migration('20261206183000_booking_times_to_ljubljana.sql'))
    const { rows } = await db.query('SELECT start_time, end_time FROM public.bookings ORDER BY id')
    expect(rows).toEqual([
      { start_time: new Date('2026-12-01T13:30:00Z'), end_time: new Date('2026-12-01T16:00:00Z') },
      { start_time: new Date('2026-05-26T12:30:00Z'), end_time: new Date('2026-05-26T15:00:00Z') },
    ])
  })
})
