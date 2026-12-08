import { beforeAll, expect, it } from 'vitest'
import { STARTING_HOURS } from '@/lib/opening-hours'
import { migratedDatabase } from './database'

const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002', MANAGER_A = '00000000-0000-4000-8000-000000000011'
let database: Awaited<ReturnType<typeof migratedDatabase>>
const manager = (query: string) => database.as('authenticated', MANAGER_A, query)
const { summer_from, summer_to, slot_interval, summer, rest, holidays } = STARTING_HOURS
const hours = (restaurant: string, week: unknown = rest) =>
  `INSERT INTO public.opening_hours VALUES ('${restaurant}', '${summer_from}', '${summer_to}', ${slot_interval}, '${JSON.stringify(summer)}', '${JSON.stringify(week)}', '${JSON.stringify(holidays)}')`
const closed = (restaurant: string, from: string, to: string, reason = 'NULL') =>
  `INSERT INTO public.closed_dates (restaurant_id, date_from, date_to, reason) VALUES ('${restaurant}', '${from}', '${to}', ${reason})`

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si') ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
    ${hours(A)}; ${hours(B)}; ${closed(B, '2027-01-04', '2027-01-08', "'Private'")};
  `)
}, 60_000)

it('managers read their own hours, and only the server writes them', async () => {
  expect(await manager('SELECT restaurant_id, rest FROM public.opening_hours')).toEqual([{ restaurant_id: A, rest }])
  await expect(manager('UPDATE public.opening_hours SET slot_interval = 15')).rejects.toThrow('permission denied')
  await expect(manager('DELETE FROM public.opening_hours')).rejects.toThrow('permission denied')
})

it('managers change only their own closed dates', async () => {
  await manager(closed(A, '2027-01-04', '2027-01-04'))
  await expect(manager(closed(B, '2027-01-04', '2027-01-04'))).rejects.toThrow('row-level security')
  expect(await manager('DELETE FROM public.closed_dates RETURNING restaurant_id')).toEqual([{ restaurant_id: A }])
})

it('guests read neither, signed in or not', async () => {
  for (const table of ['opening_hours', 'closed_dates']) {
    await expect(database.as('anon', null, `SELECT * FROM public.${table}`)).rejects.toThrow('permission denied')
    expect(await database.as('authenticated', B, `SELECT * FROM public.${table}`)).toEqual([])
  }
})

it('refuses impossible values', async () => {
  await expect(manager(closed(A, '2027-01-04', '2027-01-03'))).rejects.toThrow('check constraint')
  await expect(manager(closed(A, '2027-01-04', '2028-06-01'))).rejects.toThrow('check constraint')
  await expect(manager(closed(A, '2027-01-04', '2027-01-04', "' '"))).rejects.toThrow('check constraint')
  await database.db.exec(`DELETE FROM public.opening_hours WHERE restaurant_id = '${B}'`)
  await expect(database.db.exec(hours(B, rest.slice(1)))).rejects.toThrow('check constraint')
})
