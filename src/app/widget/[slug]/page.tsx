import { permanentRedirect } from 'next/navigation'

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ lang?: string | string[] }> }

/** The old address of table booking; links to it are out there. */
export default async function OldBookingPage({ params, searchParams }: Props) {
  const [{ slug }, { lang }] = await Promise.all([params, searchParams])
  permanentRedirect(`/r/${encodeURIComponent(slug)}/table${typeof lang === 'string' ? `?lang=${encodeURIComponent(lang)}` : ''}`)
}
