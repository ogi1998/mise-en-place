import { beforeAll, describe, expect, it } from 'vitest'
import { readdirSync, readFileSync } from 'node:fs'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11), MANAGER_B = id(12), SIGNED_IN_GUEST = id(13)

type Contact = { source: string; name: string; email: string | null; visits: number; last_visit: string | null; next_visit: string | null; today: boolean; no_shows: number }
type Data = { book: { name: string; notes: string | null }[]; contacts: Contact[] }
let database: Awaited<ReturnType<typeof migratedDatabase>>

const data = async (user: string) => (await database.as<{ data: Data }>('authenticated', user, 'SELECT public.guest_book_data() AS data'))[0].data
const write = (sql: string, user = MANAGER_A) => database.as<{ id: string }>('authenticated', user, sql)
const found = async (query: string, user = MANAGER_A) =>
  (await database.as<{ id: string; title: string; kind: string; on_date: Date | null }>('authenticated', user, 'SELECT * FROM public.search_restaurant($1)', [query]))
    .filter((row) => row.kind === 'guest')

beforeAll(async () => {
  database = await migratedDatabase()
  const booking = (restaurant: string, guest: number, days: number, status: string) =>
    `('${restaurant}', '${restaurant}', '${id(guest)}', '${status}', 'online', 2, (now() AT TIME ZONE 'Europe/Ljubljana')::date + ${days}, ((now() AT TIME ZONE 'Europe/Ljubljana')::date + (${days}) + time '12:00') AT TIME ZONE 'Europe/Ljubljana', ((now() AT TIME ZONE 'Europe/Ljubljana')::date + (${days}) + time '14:00') AT TIME ZONE 'Europe/Ljubljana')`
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si'), ('${SIGNED_IN_GUEST}', 'ana@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.service_areas (id, restaurant_id, name, slug) VALUES ('${A}', '${A}', 'Inside', 'inside'), ('${B}', '${B}', 'Inside', 'inside');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si')
      ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
    INSERT INTO public.guests (id, first_name, last_name, email, phone, auth_user_id) VALUES
      ('${id(21)}', 'Ana', 'Novak', 'ana@x.si', '041 123 456', '${SIGNED_IN_GUEST}'),
      ('${id(22)}', 'Berta', 'Drugje', 'berta@x.si', NULL, NULL),
      ('${id(23)}', 'Cene', 'Danes', NULL, '031 555 666', NULL),
      ('${id(24)}', 'Dora', 'Zvečer', NULL, '031 777 888', NULL);
    INSERT INTO public.bookings (restaurant_id, service_area_id, guest_id, status, source, party_size, booking_date, start_time, end_time) VALUES
      ${[
        booking(A, 21, -30, 'seated'), booking(A, 21, -20, 'seated'), booking(A, 21, -10, 'confirmed'), booking(A, 21, -9, 'no_show'), booking(A, 21, -8, 'cancelled'), booking(A, 21, -7, 'requested'),
        booking(A, 21, 3, 'cancelled'), booking(A, 21, 5, 'requested'), booking(A, 21, 9, 'confirmed'), booking(B, 21, -2, 'seated'), booking(B, 22, 1, 'confirmed'), booking(A, 23, 0, 'seated'), booking(A, 24, 0, 'confirmed'),
      ].join(',')};
    INSERT INTO public.vouchers (restaurant_id, type, buyer_name, buyer_email, code, status) VALUES
      ('${A}', 'value', 'Vida Bon', 'Vida@X.si', '1', 'pending'), ('${A}', 'value', 'Vida Bon', 'vida@x.si', '2', 'pending');
  `)
}, 60_000)

describe('guest list', () => {
  it('counts seated guests and past confirmed bookings as visits, and no-shows on their own; the next visit is the earliest one still on', async () => {
    const ana = (await data(MANAGER_A)).contacts.find(({ name }) => name === 'Ana Novak')!
    const day = (days: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Ljubljana' }).format(Date.now() + days * 86_400_000)
    expect(ana).toMatchObject({ visits: 3, last_visit: day(-10), today: false, no_shows: 1 })
    expect(Math.round((Date.parse(ana.next_visit!) - Date.now()) / 86_400_000)).toBe(5)
  })

  it('counts today only once the guest is seated', async () => {
    const { contacts } = await data(MANAGER_A)
    expect(contacts.find(({ name }) => name === 'Cene Danes')).toMatchObject({ visits: 1, next_visit: null, today: true })
    expect(contacts.find(({ name }) => name === 'Dora Zvečer')).toMatchObject({ visits: 0, next_visit: expect.any(String), today: true })
  })

  it('has voucher buyers once', async () => {
    expect((await data(MANAGER_A)).contacts.filter(({ source }) => source === 'voucher')).toMatchObject([{ name: 'Vida Bon', email: 'vida@x.si', visits: 0, records: [expect.any(String), expect.any(String)] }])
  })

  it('stays inside the restaurant', async () => {
    expect((await data(MANAGER_B)).contacts.map(({ name, visits }) => [name, visits]).sort()).toEqual([['Ana Novak', 1], ['Berta Drugje', 0]])
    expect(await data(SIGNED_IN_GUEST)).toEqual({ book: [], contacts: [] })
    await expect(database.as('anon', null, 'SELECT public.guest_book_data()')).rejects.toThrow('permission denied')
  })
})

describe('guest book', () => {
  it('belongs to one restaurant', async () => {
    const [{ id: entry }] = await write(`INSERT INTO public.guest_book (restaurant_id, name, email, phone, notes) VALUES ('${A}', 'Ana N.', 'ana@x.si', '+386 41 123 456', 'secret') RETURNING id`)
    expect((await data(MANAGER_A)).book).toMatchObject([{ name: 'Ana N.', notes: 'secret' }])
    for (const user of [MANAGER_B, SIGNED_IN_GUEST]) {
      expect(await write('SELECT id FROM public.guest_book', user)).toEqual([])
      expect(await write(`UPDATE public.guest_book SET name = 'x' WHERE id = '${entry}' RETURNING id`, user)).toEqual([])
      expect(await write(`DELETE FROM public.guest_book WHERE id = '${entry}' RETURNING id`, user)).toEqual([])
      await expect(write(`INSERT INTO public.guest_book (restaurant_id, name) VALUES ('${A}', 'x')`, user)).rejects.toThrow('row-level security')
    }
    await expect(write(`UPDATE public.guest_book SET restaurant_id = '${B}'`)).rejects.toThrow('row-level security')
    await expect(database.as('anon', null, 'SELECT id FROM public.guest_book')).rejects.toThrow('permission denied')
  })

  it('has an email only once, but any number of guests without one', async () => {
    await expect(write(`INSERT INTO public.guest_book (restaurant_id, name, email) VALUES ('${A}', 'Druga', 'ana@x.si')`)).rejects.toThrow('duplicate key')
    await expect(write(`INSERT INTO public.guest_book (restaurant_id, name, email) VALUES ('${A}', 'Druga', 'ANA@x.si')`)).rejects.toThrow('check constraint')
    await expect(write(`INSERT INTO public.guest_book (restaurant_id, name, tags) VALUES ('${A}', 'Druga', '{returning}')`)).rejects.toThrow('check constraint')
    expect(await write(`INSERT INTO public.guest_book (restaurant_id, name) VALUES ('${A}', 'Zala Sama'), ('${A}', 'Zala Sama') RETURNING id`)).toHaveLength(2)
    expect(await write(`INSERT INTO public.guest_book (restaurant_id, name, email) VALUES ('${B}', 'Ana', 'ana@x.si') RETURNING id`, MANAGER_B)).toHaveLength(1)
  })

  it('is found by search, each person once', async () => {
    expect(await found('zala')).toHaveLength(2)
    const ana = await found('ana')
    expect(ana).toMatchObject([{ title: 'Ana N.' }])
    expect(ana[0].on_date).not.toBeNull()
    // Only the booking has the full name.
    expect(await found('novak')).toMatchObject([{ title: 'Ana Novak', id: id(21) }])
    expect(await found('zala', MANAGER_B)).toEqual([])
    expect(await found('secret')).toEqual([])
  })
})

describe('is the same guest', () => {
  const same = async (entry: [string, string | null, string | null, string[]], other: [string, string | null, string | null]) =>
    (await database.db.query<{ same: boolean }>('SELECT public.is_same_guest($1, $2, $3, $4, $5, $6, $7) AS same', [...entry, ...other])).rows[0].same
  it('by email or phone, also earlier ones', async () => {
    expect(await same(['Ana', 'ana@x.si', null, []], ['X', ' ANA@x.si', null])).toBe(true)
    expect(await same(['Ana', 'ana@y.si', null, ['ana@x.si']], ['X', 'ana@x.si', null])).toBe(true)
    expect(await same(['Ana', null, '041 123 456', []], ['X', 'x@x.si', '+38641123456'])).toBe(true)
    expect(await same(['Ana', null, null, ['041 123 456']], ['X', null, '+38641123456'])).toBe(true)
  })
  it('but not a couple with one phone, or without anything in common', async () => {
    expect(await same(['Ana', 'ana@x.si', '041 123 456', []], ['Marko', 'marko@x.si', '041 123 456'])).toBe(false)
    expect(await same(['Ana', 'ana@x.si', '041 123 456', []], ['ana', 'druga@x.si', '041 123 456'])).toBe(true)
    expect(await same(['Ana', null, null, ['a41123456@x.si']], ['X', null, '041 123 456'])).toBe(false)
    expect(await same(['Ana', null, null, []], ['Ana', null, null])).toBe(false)
  })
})

it('moved what staff had written into the book of every restaurant the guest booked at', async () => {
  const folder = new URL('../migrations/', import.meta.url)
  const migration = readFileSync(new URL(readdirSync(folder).find((name) => name.endsWith('_guest_book.sql'))!, folder), 'utf8')
  const copy = migration.match(/INSERT INTO public\.guest_book[\s\S]*?;/)![0]
  await database.db.exec(`
    DELETE FROM public.guest_book;
    UPDATE public.guests SET internal_notes = ' Window ', email = 'Ana@X.si', favourite_wine = '{"notes": "Teran"}', locale = 'hr' WHERE id = '${id(21)}';
    UPDATE public.guests SET favourite_food = '[]', internal_notes = '' WHERE id = '${id(22)}';
    UPDATE public.guests SET birthday = '1988-08-02', first_name = '', last_name = '' WHERE id = '${id(23)}';
    ${copy}
  `)
  const { rows } = await database.db.query('SELECT restaurant_id, name, email, language, notes, favourite_wine FROM public.guest_book ORDER BY name DESC, restaurant_id')
  const ana = { name: 'Ana Novak', email: 'ana@x.si', language: null, notes: 'Window', favourite_wine: 'Teran' }
  expect(rows).toMatchObject([{ ...ana, restaurant_id: A }, { ...ana, restaurant_id: B }, { restaurant_id: A, name: '031 555 666', notes: null }])
})
