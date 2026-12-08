import VoucherMaker from '@/components/manager/vouchers/maker/VoucherMaker'
import { requireModule } from '@/lib/require-module'
import { getMakerProps } from '@/services/manager/vouchers/maker'

export default async function NewVoucherPage() {
  const { supabase, restaurantId } = await requireModule('vouchers')
  const props = await getMakerProps(supabase, restaurantId)
  return <VoucherMaker saved={null} {...props} />
}
