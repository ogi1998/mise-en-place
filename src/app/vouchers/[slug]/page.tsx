import { redirect } from 'next/navigation'
import type { LanguageSearchParams } from '@/lib/guest-language'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

/** The address from before #70, which may be on websites and in old emails. */
export default async function OldVoucherPage({ params, searchParams }: Props) {
  const [{ slug }, { lang }] = await Promise.all([params, searchParams])
  redirect(`/r/${encodeURIComponent(slug)}/vouchers${typeof lang === 'string' ? `?lang=${encodeURIComponent(lang)}` : ''}`)
}
