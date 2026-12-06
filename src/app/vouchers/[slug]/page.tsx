import { notFound } from 'next/navigation'
import VoucherOrderShell from '@/components/vouchers/VoucherOrderShell'
import { getGuestLanguage, type LanguageSearchParams } from '@/lib/guest-language'
import { BUSINESS_COLUMNS, getPayee } from '@/lib/payments/bank-transfer'
import { createSupabaseServerClient } from '@/lib/supabase-server'

type Props = { params: Promise<{ slug: string }>; searchParams: LanguageSearchParams }

export default async function VoucherOrderPage({ params, searchParams }: Props) {
  const { slug } = await params
  const supabase = await createSupabaseServerClient()

  const { data: restaurant } = await supabase
    .from('restaurants')
    .select(`id, name, currency, vouchers_enabled, available_languages, phone, email, ${BUSINESS_COLUMNS}` as const)
    .eq('slug', slug)
    .single()

  if (!restaurant) notFound()

  const { language, languages } = await getGuestLanguage(restaurant.available_languages, searchParams)
  const { name, phone, email, address, postal_code, city } = restaurant

  return (
    <VoucherOrderShell
      restaurantId={restaurant.id}
      restaurant={{ name, phone, email, address, postal_code, city }}
      enabled={restaurant.vouchers_enabled}
      currency={restaurant.currency ?? 'EUR'}
      payee={getPayee(restaurant)}
      languages={languages}
      initialLanguage={language}
    />
  )
}
