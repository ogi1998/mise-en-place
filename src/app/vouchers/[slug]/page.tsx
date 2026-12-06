import { createSupabaseServerClient } from '@/lib/supabase-server'
import { notFound } from 'next/navigation'
import GuestShell from '@/components/guest/GuestShell'
import VoucherOrderShell from '@/components/vouchers/VoucherOrderShell'

type Props = { params: Promise<{ slug: string }> }

export default async function VoucherOrderPage({ params }: Props) {
  const { slug } = await params
  const supabase = await createSupabaseServerClient()

  const { data: restaurant } = await supabase
    .from('restaurants')
    .select('id, name, currency, bank_iban, bank_name, bank_bic, bank_account_holder, vouchers_enabled, phone, email, address, city')
    .eq('slug', slug)
    .single()

  if (!restaurant) notFound()

  const r = restaurant

  if (!r.vouchers_enabled) {
    return (
      <GuestShell restaurant={r}>
        <div className="m-auto max-w-sm text-center">
          <h1 className="mb-4 text-page font-semibold">Gift Vouchers</h1>
          <p className="text-title text-muted">Online voucher ordering is not available at this time.</p>
          <p className="mt-1 text-title text-quiet">Please contact the restaurant directly.</p>
        </div>
      </GuestShell>
    )
  }

  return (
    <GuestShell restaurant={r}>
      <VoucherOrderShell
        restaurantId={r.id}
        restaurantName={r.name}
        currency={r.currency ?? 'EUR'}
        bankIban={r.bank_iban ?? null}
        bankAccountHolder={r.bank_account_holder ?? null}
        bankName={r.bank_name ?? null}
        bankBic={r.bank_bic ?? null}
      />
    </GuestShell>
  )
}
