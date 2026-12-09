import { beforeAll, expect, it } from 'vitest'
import { migratedDatabase } from './database'

/** #97: who can read and change what. Anonymous visitor, signed-in guest, manager of A, manager of B. */
const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002'
const MANAGER_A = '00000000-0000-4000-8000-000000000011', MANAGER_B = '00000000-0000-4000-8000-000000000012', GUEST = '00000000-0000-4000-8000-000000000021'
const SHARED = '00000000-0000-4000-8000-000000000031'
let database: Awaited<ReturnType<typeof migratedDatabase>>
const sql = async <T>(query: string) => (await database.db.query<T>(query)).rows
const asAnon = (query: string) => database.as('anon', null, query)
const asGuest = (query: string) => database.as('authenticated', GUEST, query)
const asManagerA = (query: string) => database.as('authenticated', MANAGER_A, query)

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si'), ('${GUEST}', 'guest@x.si');
    INSERT INTO public.restaurants (id, name, slug, bank_iban, email) VALUES ('${A}', 'A', 'a', 'SI56 0000 0000 0000 001', 'owner-a@x.si'), ('${B}', 'B', 'b', 'SI56 0000 0000 0000 002', 'owner-b@x.si');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si')
      ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
    INSERT INTO public.guests (id, first_name, last_name, email) VALUES ('${SHARED}', 'Ana', 'Novak', 'ana@x.si');
    INSERT INTO public.bookings (restaurant_id, guest_id, party_size, booking_date, start_time, end_time) VALUES
      ('${A}', '${SHARED}', 2, '2027-01-08', '2027-01-08 18:00+01', '2027-01-08 20:00+01'),
      ('${B}', '${SHARED}', 2, '2027-01-09', '2027-01-09 18:00+01', '2027-01-09 20:00+01');
    INSERT INTO public.tables (restaurant_id, service_area_id, name, seats, min_seats, max_seats, is_active)
      SELECT '${B}', id, 'B1', 4, 2, 4, true FROM public.service_areas WHERE restaurant_id = '${B}' LIMIT 1;
  `)
}, 60_000)

it('a manager can’t move themselves to another restaurant', async () => {
  await asManagerA(`UPDATE public.profiles SET restaurant_id = '${B}' WHERE id = '${MANAGER_A}'`)
  await asManagerA(`UPDATE public.profiles SET email = 'new@x.si' WHERE id = '${MANAGER_A}'`)
  expect(await sql(`SELECT restaurant_id, role FROM public.profiles WHERE id = '${MANAGER_A}'`)).toEqual([{ restaurant_id: A, role: 'manager' }])
  expect(await sql(`SELECT email FROM public.profiles WHERE id = '${MANAGER_A}'`)).toEqual([{ email: 'a@x.si' }])
  // Their own profile can still be read: the app needs it.
  expect(await asManagerA('SELECT restaurant_id FROM public.profiles')).toEqual([{ restaurant_id: A }])
})

it('visitors and signed-in guests can’t read restaurants; a manager reads only their own', async () => {
  expect(await asAnon('SELECT id FROM public.restaurants')).toEqual([])
  expect(await asGuest('SELECT id FROM public.restaurants')).toEqual([])
  expect(await asManagerA('SELECT id, bank_iban FROM public.restaurants')).toEqual([{ id: A, bank_iban: 'SI56 0000 0000 0000 001' }])
})

it('a manager can’t change the shared guest row, also when the guest booked with them', async () => {
  await asManagerA(`UPDATE public.guests SET email = 'someone@else.si', first_name = 'X' WHERE id = '${SHARED}'`)
  expect(await sql(`SELECT first_name, email FROM public.guests WHERE id = '${SHARED}'`)).toEqual([{ first_name: 'Ana', email: 'ana@x.si' }])
  // Reading stays: the guest booked with them.
  expect(await asManagerA('SELECT first_name FROM public.guests')).toEqual([{ first_name: 'Ana' }])
})

it('nobody else reads the old v4 tables of a restaurant', async () => {
  for (const table of ['tables', 'special_days', 'weekly_schedules', 'booking_rules']) {
    expect([table, await asAnon(`SELECT 1 FROM public.${table}`)]).toEqual([table, []])
    expect([table, await asGuest(`SELECT 1 FROM public.${table}`)]).toEqual([table, []])
    expect([table, await asManagerA(`SELECT restaurant_id FROM public.${table} WHERE restaurant_id <> '${A}'`)]).toEqual([table, []])
  }
  expect(await database.as('authenticated', MANAGER_B, 'SELECT name FROM public.tables')).toEqual([{ name: 'B1' }])
})

it('visitors and guests read no personal data', async () => {
  for (const table of ['guests', 'bookings', 'booking_tables', 'vouchers', 'voucher_drafts', 'event_signups', 'guest_book', 'messages', 'profiles']) {
    expect([table, await asAnon(`SELECT 1 FROM public.${table}`).catch(() => [])]).toEqual([table, []])
    expect([table, await asGuest(`SELECT 1 FROM public.${table}`).catch(() => [])]).toEqual([table, []])
  }
})
