import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'

export default async function DashboardPage() {
  const supabase = createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: shop } = await supabase
    .from('shops')
    .select('*')
    .eq('owner_id', user.id)
    .single()

  if (!shop) redirect('/signup')

  const startOfDay = new Date()
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date()
  endOfDay.setHours(23, 59, 59, 999)

  const { data: appointments } = await supabase
    .from('appointments')
    .select('id, start_time, status, customers(name, phone), services(name), staff(name)')
    .eq('shop_id', shop.id)
    .gte('start_time', startOfDay.toISOString())
    .lte('start_time', endOfDay.toISOString())
    .order('start_time', { ascending: true })

  const bookingUrl = `/book/${shop.slug}`

  return (
    <div>
      <p className="text-sm text-neutral-500 mb-6">Today's appointments</p>

      {!appointments || appointments.length === 0 ? (
        <div className="text-center py-16 text-neutral-400">
          <p>No appointments booked for today yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map((appt: any) => (
            <div
              key={appt.id}
              className="bg-white border border-neutral-200 rounded-lg px-5 py-4 flex items-center justify-between"
            >
              <div>
                <p className="font-medium text-neutral-900">
                  {appt.customers?.name} — {appt.services?.name}
                </p>
                <p className="text-sm text-neutral-500">
                  with {appt.staff?.name} · {appt.customers?.phone}
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium text-neutral-900">
                  {new Date(appt.start_time).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                <p className="text-xs uppercase tracking-wide text-neutral-400">
                  {appt.status}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
