import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { startPath } from '@/lib/ui-preferences'

/** The bare address opens this device's start page. Visitors who aren't signed in never get here: middleware.ts. */
export default async function RootPage() {
  const cookieStore = await cookies()
  redirect(startPath((name) => cookieStore.get(name)?.value))
}
