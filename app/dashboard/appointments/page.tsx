import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'
import AppointmentsManager from './AppointmentsManager'

export default async function AppointmentsPage() {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: shop } = await supabase.from('shops').select('id').eq('owner_id', user.id).single()
  if (!shop) redirect('/signup')

  const [{ data: appointments }, { data: staff }, { data: services }] = await Promise.all([
    supabase
      .from('appointments')
      .select('id, start_time, end_time, status, staff_id, service_id, customers(name, phone)')
      .eq('shop_id', shop.id)
      .order('start_time', { ascending: false })
      .limit(100),
    supabase.from('staff').select('id, name').eq('shop_id', shop.id).eq('is_active', true),
    supabase.from('services').select('id, name, duration_minutes').eq('shop_id', shop.id).eq('is_active', true),
  ])

  return (
    <AppointmentsManager
      shopId={shop.id}
      initialAppointments={(appointments as any) ?? []}
      staff={staff ?? []}
      services={services ?? []}
    />
  )
}
