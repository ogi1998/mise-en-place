import { beforeAll, expect, it } from 'vitest'
import { clashingCodes, roomProblem, type Room } from '@/lib/areas'
import { migratedDatabase } from './database'

const A = '00000000-0000-4000-8000-000000000001', B = '00000000-0000-4000-8000-000000000002', MANAGER_A = '00000000-0000-4000-8000-000000000011'
let database: Awaited<ReturnType<typeof migratedDatabase>>
const sql = async <T>(query: string) => (await database.db.query<T>(query)).rows
const open = async (restaurant: string) =>
  (await sql<{ name: string }>(`SELECT name FROM public.service_areas WHERE restaurant_id = '${restaurant}' AND is_active ORDER BY sort_order`)).map(({ name }) => name)
const rooms = (restaurant: string) =>
  sql<Room>(`SELECT id, name, is_indoor, is_active, code_prefix, first_number, table_count FROM public.service_areas WHERE restaurant_id = '${restaurant}' ORDER BY sort_order`)
const save = (list: Partial<Room>[], from = '06-01', to = '08-31', user: string | null = MANAGER_A) =>
  database.as(user ? 'authenticated' : 'anon', user, 'SELECT public.save_service_areas($1, true, $2, $3)', [JSON.stringify(list), from, to])
/** Every room of A as it is, with some of them changed. */
const withChanges = async (changes: Record<string, Partial<Room>>) => (await rooms(A)).map((room) => ({ ...room, ...changes[room.name] }))

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si') ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
  `)
}, 60_000)

it('a new restaurant starts as in the spec, with the client’s table codes', async () => {
  expect(await open(A)).toEqual(['Dining hall 1', 'Dining hall 2', 'Terrace'])
  expect((await rooms(A)).map(({ code_prefix, first_number, table_count }) => `${code_prefix}${first_number}×${table_count}`)).toEqual(['R1×2', 'D1×3', 'B1×5', 'T1×9'])
  expect(await sql(`SELECT guests_choose_area, terrace_from, terrace_to FROM public.restaurants WHERE id = '${A}'`)).toEqual([{ guests_choose_area: false, terrace_from: '07-01', terrace_to: '09-13' }])
})

it('saving changes exactly the rooms of the own restaurant', async () => {
  const theirs = (await rooms(B)).find(({ name }) => name === 'Dining hall 3')!
  await save([...(await withChanges({ 'Dining hall 1': { is_active: false }, 'Dining hall 2': { is_active: false, name: ' Klet ' }, 'Dining hall 3': { is_active: true }, Terrace: { is_active: false } })), { ...theirs, is_active: true }])
  expect(await open(A)).toEqual(['Dining hall 3'])
  expect((await rooms(A))[1].name).toBe('Klet')
  expect(await open(B)).toEqual(['Dining hall 1', 'Dining hall 2', 'Terrace'])
  expect(await sql('SELECT slug, guests_choose_area, terrace_from FROM public.restaurants ORDER BY slug')).toEqual([
    { slug: 'a', guests_choose_area: true, terrace_from: '06-01' }, { slug: 'b', guests_choose_area: false, terrace_from: '07-01' },
  ])
})

it('rooms may swap numbers in one save; a code is never in two rooms', async () => {
  await save(await withChanges({ 'Dining hall 1': { code_prefix: 'D', first_number: 4, table_count: 3 }, Klet: { code_prefix: 'D', first_number: 1, table_count: 3 } }))
  expect((await rooms(A)).slice(0, 2).map(({ code_prefix, first_number }) => `${code_prefix}${first_number}`)).toEqual(['D4', 'D1'])
  await expect(save(await withChanges({ Klet: { first_number: 2 } }))).rejects.toThrow('table_codes_overlap')
  // Rooms without tables have no codes to share.
  await save(await withChanges({ Klet: { first_number: 2, table_count: 0 } }))
})

it('the app and the database agree on the rules for codes', async () => {
  const cases: Record<string, Partial<Room>> = {
    'no name': { name: ' ' },
    'lower case': { code_prefix: 'r' },
    'four letters': { code_prefix: 'ABCD' },
    'a digit': { code_prefix: 'R1' },
    'first number 0': { first_number: 0 },
    'first number 97': { first_number: 97 },
    'past 99': { first_number: 90, table_count: 11 },
    'up to 99': { first_number: 90, table_count: 10 },
    'Č': { code_prefix: 'Č' },
    'a clash': { code_prefix: 'T', first_number: 9, table_count: 1 },
  }
  for (const [label, change] of Object.entries(cases)) {
    const list = await withChanges({ 'Dining hall 3': change })
    const app = list.map(roomProblem).find(Boolean) ?? clashingCodes(list)
    const database = await save(list).then(() => null, (error: Error) => error.message)
    expect([label, !!app], database ?? 'saved').toEqual([label, !!database])
  }
  // The terrace keeps T.
  const terrace = await withChanges({ Terrace: { code_prefix: 'G' } })
  expect(terrace.map(roomProblem).find(Boolean)).toMatch(/T codes/)
  await expect(save(terrace)).rejects.toThrow('service_areas_terrace_prefix')
})

it('saves nothing when something is wrong', async () => {
  const before = await open(A)
  await expect(save([], '13-01')).rejects.toThrow('check constraint')
  await expect(save([], '06-01', '06-01')).rejects.toThrow('check constraint')
  await expect(save([], '06-01', '08-31', B)).rejects.toThrow('not_a_manager') // a signed-in guest
  await expect(save([], '06-01', '08-31', null)).rejects.toThrow('permission denied')
  expect(await open(A)).toEqual(before)
})

it('guests can’t read rooms; managers read only their own', async () => {
  expect(await database.as('anon', null, 'SELECT id FROM public.service_areas')).toEqual([])
  expect(await database.as('authenticated', '00000000-0000-4000-8000-000000000099', 'SELECT id FROM public.service_areas')).toEqual([])
  expect(await database.as<{ restaurant_id: string }>('authenticated', MANAGER_A, 'SELECT DISTINCT restaurant_id FROM public.service_areas')).toEqual([{ restaurant_id: A }])
})

it('a booking needs no room, and stays when its room is deleted', async () => {
  const add = (area: string) => sql(`INSERT INTO public.bookings (restaurant_id, service_area_id, party_size, booking_date, start_time, end_time)
    VALUES ('${A}', ${area}, 2, '2027-01-08', '2027-01-08 18:00+01', '2027-01-08 20:00+01')`)
  await add('NULL')
  await add(`'${(await rooms(A)).find(({ name }) => name === 'Terrace')!.id}'`)
  await sql(`DELETE FROM public.service_areas WHERE restaurant_id = '${A}' AND name = 'Terrace'`)
  expect(await sql(`SELECT service_area_id FROM public.bookings WHERE restaurant_id = '${A}'`)).toEqual([{ service_area_id: null }, { service_area_id: null }])
})

it('rooms from before #79 get codes by their order: halls R, D, B, the terrace T', async () => {
  const old = await migratedDatabase({ before: '20261209131918' })
  await old.db.exec(`
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a');
    DELETE FROM public.service_areas;
    INSERT INTO public.service_areas (restaurant_id, name, sort_order, is_indoor, is_active) VALUES
      ('${A}', 'Restavracija', 1, true, true), ('${A}', 'Terasa', 2, false, true), ('${A}', 'Klet', 3, true, false), ('${A}', 'Vrt', 4, false, false);
  `)
  const { readFileSync } = await import('node:fs')
  await old.db.exec(`BEGIN; ${readFileSync(new URL('../migrations/20261209131918_table_codes.sql', import.meta.url), 'utf8')}; COMMIT;`)
  const after = await old.db.query<{ name: string; code: string }>(`SELECT name, code_prefix || first_number || '×' || table_count AS code FROM public.service_areas ORDER BY sort_order`)
  expect(after.rows).toEqual([
    { name: 'Restavracija', code: 'R1×2' }, { name: 'Terasa', code: 'T1×9' }, { name: 'Klet', code: 'D1×3' }, { name: 'Vrt', code: 'T10×0' },
  ])
}, 60_000)
