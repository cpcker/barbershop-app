import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import ServicesManager from './ServicesManager'

export default async function ServicesPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: shop } = await supabase.from('shops').select('id').eq('owner_id', user.id).single()
  if (!shop) redirect('/signup')

  const { data: services } = await supabase
    .from('services')
    .select('id, name, duration_minutes, price, is_active')
    .eq('shop_id', shop.id)
    .order('created_at', { ascending: true })

  return <ServicesManager shopId={shop.id} initialServices={services ?? []} />
}
