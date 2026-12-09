import { beforeAll, describe, expect, it } from 'vitest'
import { migratedDatabase } from './database'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1), B = id(2), MANAGER_A = id(11), MANAGER_B = id(12)
const ANA = id(21), ANA_AGAIN = id(22), BOR = id(23), CENE = id(24), AT_B = id(25)
const TODAY = `(now() AT TIME ZONE 'Europe/Ljubljana')::date`

let database: Awaited<ReturnType<typeof migratedDatabase>>
const booking = (n: number, restaurant: string, guest: string, status: string, language = 'sl') => `
  INSERT INTO public.bookings (id, restaurant_id, guest_id, status, source, party_size, booking_date, start_time, end_time, language)
  VALUES ('${id(100 + n)}', '${restaurant}', '${guest}', '${status}', 'phone', 2, ${TODAY} - ${n}, (${TODAY} - ${n} + time '12:00') AT TIME ZONE 'Europe/Ljubljana',
    (${TODAY} - ${n} + time '14:00') AT TIME ZONE 'Europe/Ljubljana', '${language}');`
const suggest = async (query: string, manager = MANAGER_A) =>
  database.as<{ name: string; email: string | null; phone: string | null; language: string | null }>('authenticated', manager, `SELECT * FROM public.suggest_guests('${query}')`)

beforeAll(async () => {
  database = await migratedDatabase()
  await database.db.exec(`
    INSERT INTO auth.users (id, email) VALUES ('${MANAGER_A}', 'a@x.si'), ('${MANAGER_B}', 'b@x.si');
    INSERT INTO public.restaurants (id, name, slug) VALUES ('${A}', 'A', 'a'), ('${B}', 'B', 'b');
    INSERT INTO public.profiles (id, restaurant_id, role, email) VALUES ('${MANAGER_A}', '${A}', 'manager', 'a@x.si'), ('${MANAGER_B}', '${B}', 'manager', 'b@x.si');
    INSERT INTO public.guests (id, first_name, last_name, email, phone) VALUES
      ('${ANA}', 'Ana', 'Črnič', 'ana@x.si', '041 111 222'), ('${ANA_AGAIN}', 'Ana', 'Crnic', 'ANA@x.si', NULL),
      ('${BOR}', 'Bor', 'Ancelj', NULL, '031 555 666'), ('${CENE}', 'Cene', 'Anžur', 'cene@x.si', NULL), ('${AT_B}', 'Ana', 'Bergant', 'bergant@x.si', NULL);
    INSERT INTO public.guest_book (restaurant_id, name, email, phone, language) VALUES ('${A}', 'Ana Črnič-Kos', 'ana@x.si', '+386 41 111 222', 'en');
    ${booking(1, A, ANA, 'confirmed')} ${booking(2, A, ANA_AGAIN, 'seated')} ${booking(3, A, BOR, 'confirmed', 'de')} ${booking(4, A, CENE, 'declined')} ${booking(5, B, AT_B, 'confirmed')}
  `)
}, 60_000)

describe('suggested guests', () => {
  it('ignores accents and capitals, puts the guest book first and shows each person once', async () => {
    expect(await suggest('crnic')).toEqual([{ name: 'Ana Črnič-Kos', email: 'ana@x.si', phone: '+386 41 111 222', language: 'en' }])
    expect(await suggest('AN')).toEqual([
      { name: 'Ana Črnič-Kos', email: 'ana@x.si', phone: '+386 41 111 222', language: 'en' },
      { name: 'Bor Ancelj', email: null, phone: '031 555 666', language: 'de' },
    ])
  })

  it('leaves out declined bookings, other restaurants and too short queries', async () => {
    expect(await suggest('anzur')).toEqual([])
    expect(await suggest('bergant')).toEqual([])
    expect(await suggest('bergant', MANAGER_B)).toEqual([{ name: 'Ana Bergant', email: 'bergant@x.si', phone: null, language: 'sl' }])
    expect(await suggest('a')).toEqual([])
    expect(await suggest('%')).toEqual([])
  })

  it('gives guests nothing', async () => {
    await expect(database.as('anon', null, `SELECT * FROM public.suggest_guests('ana')`)).rejects.toThrow('permission denied')
  })
})

describe('what staff write on a booking', () => {
  it('takes email as the way it came in, and limits the new texts', async () => {
    const add = (extra: string) => database.db.exec(`${booking(9, A, BOR, 'confirmed')} UPDATE public.bookings SET ${extra} WHERE id = '${id(109)}'; DELETE FROM public.bookings WHERE id = '${id(109)}'`)
    await expect(add(`source = 'email', occasion = 'Birthday', allergy_note = 'Nuts'`)).resolves.toBeDefined()
    await expect(add(`source = 'fax'`)).rejects.toThrow('bookings_source_check')
    await expect(add(`allergy_note = repeat('x', 301)`)).rejects.toThrow('allergy_note')
    await expect(add(`occasion = repeat('x', 61)`)).rejects.toThrow('occasion')
  })

  it('lets a guest be only a name', async () => {
    await expect(database.db.exec(`INSERT INTO public.guests (first_name, last_name) VALUES ('Walk', 'In')`)).resolves.toBeDefined()
  })
})
