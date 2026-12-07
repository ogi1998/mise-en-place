import { beforeAll, describe, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11), MANAGER_B = id(12), SIGNED_IN_GUEST = id(13)

type Row = { kind: string; rank: number; title: string; number: string | null; status: string | null; on_date: Date | null }
let database: Awaited<ReturnType<typeof migratedDatabase>>

const search = (query: string, user: string | null = MANAGER_A) =>
  database.as<Row>('authenticated', user, 'SELECT * FROM public.search_restaurant($1)', [query])
const titles = async (query: string, kind: string, user?: string) => (await search(query, user)).filter((row) => row.kind === kind).map((row) => row.title)
const numbers = async (query: string) => (await search(query)).filter((row) => row.kind === 'booking').map((row) => row.number)

beforeAll(async () => {
  database = await migratedDatabase()
  const booking = (n: number, restaurant: string, guest: number | null, days: number, status = 'confirmed') =>
    `('${restaurant}', '${restaurant}', ${guest ? `'${id(guest)}'` : 'NULL'}, ${n}, '${status}', 'online', 2, current_date + ${days}, now() + interval '${days} days', now() + interval '${days} days 2 hours')`
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si'), ('${SIGNED_IN_GUEST}', 'ana@example.com');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.service_areas (id, restaurant_id, name, slug) VALUES ('${A}', '${A}', 'Inside', 'inside'), ('${B}', '${B}', 'Inside', 'inside');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si')
      ON CONFLICT (id) DO UPDATE SET restaurant_id = excluded.restaurant_id;
    INSERT INTO public.guests (id, first_name, last_name, email, phone, auth_user_id, internal_notes) VALUES
      ('${id(21)}', 'Žiga', 'Črnič', 'ziga@example.com', '+386 41 123 456', NULL, 'secretnote'),
      ('${id(22)}', 'Ana', 'Novak', 'ana@example.com', '031/555-666', '${SIGNED_IN_GUEST}', NULL),
      ('${id(23)}', 'Đorđe', 'Strauß', 'dj@example.com', '+43 664 1234567', NULL, NULL),
      ('${id(24)}', 'Berta', 'Drugje', 'berta@example.com', '+386 70 999 888', NULL, NULL),
      ('${id(25)}', 'Nihče', 'Nikoli', 'nobody@example.com', NULL, NULL, NULL);
    INSERT INTO public.bookings (restaurant_id, service_area_id, guest_id, booking_number, status, source, party_size, booking_date, start_time, end_time) VALUES
      ${[booking(35, A, 21, 3), booking(135, A, 22, -10), booking(36, A, 22, 1, 'cancelled'), booking(37, A, 22, 20), booking(38, A, 22, -45), booking(39, A, 23, 5), booking(40, A, null, 2), booking(41, B, 24, 2), booking(42, B, 22, 4)].join(',')};
    INSERT INTO public.events (restaurant_id, name, date, time_start, time_end) VALUES
      ('${A}', 'Večer vina', current_date + 9, '18:00', '22:00'), ('${A}', 'Vinska pot', current_date - 9, '18:00', '22:00'), ('${B}', 'Večer drugje', current_date + 9, '18:00', '22:00');
    INSERT INTO public.vouchers (restaurant_id, type, buyer_name, buyer_email, buyer_phone, recipient_name, code, status, expires_at, dedication) VALUES
      ('${A}', 'value', 'Ana Novak', 'kupec@example.com', '040 777 888', 'Maja Košir', '#012-2026', 'active', now() - interval '1 day', 'secretnote'),
      ('${B}', 'value', 'Ana Drugje', 'x@example.com', NULL, NULL, '#012-2026', 'pending', NULL, NULL);
  `)
}, 60_000)

describe('finds guests', () => {
  it.each([
    ['crnic', 'Žiga Črnič'],
    ['ČRN', 'Žiga Črnič'],
    ['črnič žiga', 'Žiga Črnič'],
    ['  novak   ana ', 'Ana Novak'],
    ['ziga@example', 'Žiga Črnič'],
    ['dorde strauss', 'Đorđe Strauß'],
    ['041123456', 'Žiga Črnič'],
    ['041 123 456', 'Žiga Črnič'],
    ['+386 41 12 34 56', 'Žiga Črnič'],
    ['0038641123456', 'Žiga Črnič'],
    ['+386 31 555 666', 'Ana Novak'],
    ['0043 664 1234567', 'Đorđe Strauß'],
    ['ana 031', 'Ana Novak'],
  ])('%s → %s', async (query, name) => expect(await titles(query, 'guest')).toEqual([name]))

  it('lists a person once, however often they came', async () => {
    expect(await titles('novak', 'guest')).toEqual(['Ana Novak'])
  })
})

describe('finds bookings', () => {
  it('coming ones first, then past; not older than 30 days', async () => {
    expect(await numbers('novak')).toEqual(['36', '37', '135'])
  })

  it.each(['35', '#35', '#0035', '0035'])('by exact number: %s', async (query) => expect(await numbers(query)).toEqual(['35']))

  it('without a guest by number', async () => expect(await numbers('#40')).toEqual(['40']))
})

it('finds events, the next one first', async () => {
  expect(await titles('vin', 'event')).toEqual(['Večer vina', 'Vinska pot'])
  expect(await titles('vecer', 'event')).toEqual(['Večer vina'])
})

it.each(['012-2026', '#012', 'kosir', 'kupec@', '+38640777888'])('finds vouchers: %s', async (query) => {
  const found = (await search(query)).filter((row) => row.kind === 'voucher')
  expect(found).toMatchObject([{ title: 'Ana Novak', number: '#012-2026', status: 'expired' }])
})

describe('finds nothing', () => {
  it.each(['', ' ', 'a', '%', '__', '%%', '\\', "' OR 1=1 --", 'secretnote', 'zzz'])('for %j', async (query) => expect(await search(query)).toEqual([]))
})

it('shows at most 5 of a kind', async () => {
  const rows = await search('example')
  expect(rows.filter((row) => row.kind === 'booking')).toHaveLength(5)
  expect(Math.max(...rows.map((row) => row.rank))).toBeLessThanOrEqual(5)
})

describe('stays inside the restaurant', () => {
  it('for managers', async () => {
    expect(await search('drugje')).toEqual([])
    expect(await search('berta')).toEqual([])
    expect((await search('drugje', MANAGER_B)).map((row) => row.kind).sort()).toEqual(['booking', 'event', 'guest', 'voucher'])
    // Ana is a guest of both, but each sees only their own bookings with her.
    expect((await search('novak', MANAGER_B)).filter((row) => row.kind === 'booking').map((row) => row.number)).toEqual(['42'])
  })

  it('for a guest who signed in to book', async () => expect(await search('novak', SIGNED_IN_GUEST)).toEqual([]))

  it('for the public key', async () => {
    await expect(database.as('anon', null, `SELECT * FROM public.search_restaurant('novak')`)).rejects.toThrow('permission denied')
  })
})
