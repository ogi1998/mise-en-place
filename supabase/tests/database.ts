import { readdirSync, readFileSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

/**
 * An in-memory Postgres with every real migration, so tests run against the real tables and RLS policies.
 * `before`: stops before this file, to test what a migration does to existing data.
 */
export async function migratedDatabase({ before = '~' } = {}) {
  const db = new PGlite()
  // What Supabase brings along.
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY, email text);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets (id text PRIMARY KEY, name text, public boolean);
    CREATE TABLE storage.objects (id uuid PRIMARY KEY, bucket_id text, name text);
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql AS $$ SELECT string_to_array(name, '/') $$;
    GRANT USAGE ON SCHEMA auth, public TO anon, authenticated, service_role;
    ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT EXECUTE ON FUNCTIONS TO anon, authenticated, service_role;
  `)
  const folder = new URL('../migrations/', import.meta.url)
  for (const file of readdirSync(folder).filter((name) => name.endsWith('.sql') && name < before).sort()) {
    await db.exec(`BEGIN; ${readFileSync(new URL(file, folder), 'utf8')}\n; COMMIT;`).catch((error) => {
      throw new Error(`${file}: ${error.message}`)
    })
  }

  return {
    db,
    /** Runs one query the way the API does: as a role, signed in as a user or not. */
    async as<T>(role: 'anon' | 'authenticated', user: string | null, sql: string, params: unknown[] = []) {
      return db.transaction(async (tx) => {
        await tx.query(`SELECT set_config('test.uid', $1, true)`, [user ?? ''])
        await tx.exec(`SET LOCAL ROLE ${role}`)
        return (await tx.query<T>(sql, params)).rows
      })
    },
  }
}
