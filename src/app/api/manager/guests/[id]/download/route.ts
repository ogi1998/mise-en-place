import { NextRequest, NextResponse } from 'next/server'
import { today } from '@/lib/dates'
import { getApiManager } from '@/lib/manager-api'
import { personRecords } from '@/services/manager/guests/people'
import { getPerson } from '@/services/manager/guests/queries'

/** One file with everything this restaurant holds about a guest, for when they ask for their data. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const manager = await getApiManager('guests')
  if (manager.response) return manager.response

  const person = await getPerson(manager.supabase, id)
  if (person === undefined) return NextResponse.json({ error: 'This guest is no longer in the list. Please reload the page.' }, { status: 404 })
  const { data, error } = person ? await manager.supabase.rpc('guest_export', personRecords(person)) : { data: null, error: null }
  if (error) console.error('[manager/guests download]', error)
  if (!data) return NextResponse.json({ error: 'The data could not be downloaded. Please try again.' }, { status: 500 })

  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'content-disposition': `attachment; filename="guest-data-${today()}.json"`,
      'cache-control': 'private, no-store',
    },
  })
}
