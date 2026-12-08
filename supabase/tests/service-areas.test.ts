import { beforeAll, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002', MANAGER_A = '00000000-0000-4000-8000-000000000011'
let database: Awaited<ReturnType<typeof migratedDatabase>>
const sql = async <T>(query: string) => (await database.db.query<T>(query)).rows
const open = async (restaurant: string) =>
  (await sql<{ name: string }>(`SELECT name FROM public.service_areas WHERE restaurant_id = '${restaurant}' AND is_active ORDER BY sort_order`)).map(({ name }) => name)
const room = async (restaurant: string, name: string) => (await sql<{ id: string }>(`SELECT id FROM public.service_areas WHERE restaurant_id = '${restaurant}' AND name = '${name}'`))[0].id
const save = (rooms: string[], from = '06-01', to = '08-31', user: string | null = MANAGER_A) =>
  database.as(user ? 'authenticated' : 'anon', user, 'SELECT public.save_service_areas($1, true, $2, $3)', [rooms, from, to])

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si') ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
  `)
}, 60_000)

it('a new restaurant starts as in the spec', async () => {
  expect(await open(A)).toEqual(['Dining hall 1', 'Dining hall 2', 'Terrace'])
  expect(await sql(`SELECT guests_choose_area, terrace_from, terrace_to FROM public.restaurants WHERE id = '${A}'`)).toEqual([{ guests_choose_area: false, terrace_from: '07-01', terrace_to: '09-13' }])
})

it('saving opens exactly the chosen rooms of the own restaurant', async () => {
  await save([await room(A, 'Dining hall 3'), await room(B, 'Dining hall 3')])
  expect(await open(A)).toEqual(['Dining hall 3'])
  expect(await open(B)).toEqual(['Dining hall 1', 'Dining hall 2', 'Terrace'])
  expect(await sql('SELECT slug, guests_choose_area, terrace_from FROM public.restaurants ORDER BY slug')).toEqual([
    { slug: 'a', guests_choose_area: true, terrace_from: '06-01' }, { slug: 'b', guests_choose_area: false, terrace_from: '07-01' },
  ])
})

it('saves nothing when something is wrong', async () => {
  const before = await open(A)
  await expect(save([], '13-01')).rejects.toThrow('check constraint')
  await expect(save([], '06-01', '06-01')).rejects.toThrow('check constraint')
  await expect(save([], '06-01', '08-31', B)).rejects.toThrow('not_a_manager') // a signed-in guest
  await expect(save([], '06-01', '08-31', null)).rejects.toThrow('permission denied')
  expect(await open(A)).toEqual(before)
})

it('a booking needs no room, and stays when its room is deleted', async () => {
  const add = (area: string) => sql(`INSERT INTO public.bookings (restaurant_id, service_area_id, party_size, booking_date, start_time, end_time)
    VALUES ('${A}', ${area}, 2, '2027-01-08', '2027-01-08 18:00+01', '2027-01-08 20:00+01')`)
  await add('NULL')
  await add(`'${await room(A, 'Terrace')}'`)
  await sql(`DELETE FROM public.service_areas WHERE restaurant_id = '${A}' AND name = 'Terrace'`)
  expect(await sql(`SELECT service_area_id FROM public.bookings WHERE restaurant_id = '${A}'`)).toEqual([{ service_area_id: null }, { service_area_id: null }])
})
