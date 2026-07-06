import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import StaffManager from './StaffManager'

export default async function StaffPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: shop } = await supabase.from('shops').select('id').eq('owner_id', user.id).single()
  if (!shop) redirect('/signup')

  const { data: staff } = await supabase
    .from('staff')
    .select('id, name, is_active')
    .eq('shop_id', shop.id)
    .order('created_at', { ascending: true })

  return <StaffManager shopId={shop.id} initialStaff={staff ?? []} />
}
