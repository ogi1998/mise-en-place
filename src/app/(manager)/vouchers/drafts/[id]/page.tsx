import { notFound, redirect } from 'next/navigation'
import { z } from 'zod'
import VoucherMaker from '@/components/manager/vouchers/maker/VoucherMaker'
import { openPath } from '@/lib/open-link'
import { requireModule } from '@/lib/require-module'
import { readDraft } from '@/services/manager/vouchers/draft'
import { getMakerProps } from '@/services/manager/vouchers/maker'

export default async function VoucherDraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!z.guid().safeParse(id).success) notFound()
  const { supabase, restaurantId } = await requireModule('vouchers')
  const { data } = await supabase.from('voucher_drafts').select('draft').eq('id', id).eq('restaurant_id', restaurantId).maybeSingle()
  if (!data) {
    // Issued in the meantime, or opened with the browser's Back button.
    const { data: voucher } = await supabase.from('vouchers').select('id').eq('request_id', id).eq('restaurant_id', restaurantId).maybeSingle()
    redirect(voucher ? openPath('/vouchers', voucher.id, 0) : '/vouchers')
  }
  const props = await getMakerProps(supabase, restaurantId)
  return <VoucherMaker key={id} saved={{ id, draft: readDraft(data.draft, props.offer, props.today) }} {...props} />
}
