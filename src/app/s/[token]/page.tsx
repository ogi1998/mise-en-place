import type { Metadata } from 'next'
import { cookies } from 'next/headers'
import { notFound } from 'next/navigation'
import SignupPage from '@/components/guest/SignupPage'
import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { GUEST_THEME_COOKIE, toGuestTheme } from '@/lib/guest-theme'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createAdminSupabaseClient } from '@/lib/supabase-admin'
import { isSignupToken, signupView } from '@/services/guest/events/signup-view'
import { guestTexts } from '@/services/guest/events/view'

type Props = { params: Promise<{ token: string }>; searchParams: LanguageSearchParams }

// The address is the key: keep it out of search engines, and don't pass it on to pages the guest opens from here.
export const metadata: Metadata = { title: 'Prijava', robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** A guest's private link. No login: whoever has the token sees this one signup, and nothing else. */
export default async function SignupStatusPage({ params, searchParams }: Props) {
  const { token } = await params
  if (!isSignupToken(token)) notFound()

  const { data, error } = await createAdminSupabaseClient()
    .from('event_signups')
    .select(`reference, name, places, state, payment_method, amount_cents, paid_at, hold_expires_at, arrival_time,
      events(kind, name, status, texts, date, time_start, time_end), restaurants(slug, name, phone, email, available_languages, ${BUSINESS_COLUMNS})` as const)
    .eq('access_token', token)
    .maybeSingle()
  if (error) console.error('[signup page]', error)
  if (!data?.events || !data.restaurants) notFound()

  const { events: event, restaurants, ...signup } = data
  const { slug, name, phone, email, address, postal_code, city } = restaurants
  const { language, languages } = await getGuestLanguage(restaurants.available_languages, searchParams)

  return (
    <SignupPage
      slug={slug}
      restaurant={{ name, phone, email, address, postal_code, city }}
      view={signupView(signup, event, guestTexts(event.texts), new Date())}
      payee={getPayee(restaurants)}
      languages={languages}
      initialLanguage={language}
      initialTheme={toGuestTheme((await cookies()).get(GUEST_THEME_COOKIE)?.value)}
    />
  )
}
