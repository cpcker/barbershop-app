import { createAdminClient } from '@/lib/supabase-admin'

export default async function AdminOverviewPage() {
  // Uses the admin (secret key) client because this needs to see across
  // every shop — regular RLS-scoped queries would only show one shop's data.
  const supabase = createAdminClient()

  const startOfMonth = new Date()
  startOfMonth.setDate(1)
  startOfMonth.setHours(0, 0, 0, 0)

  const [
    { count: totalShops },
    { count: activeShops },
    { count: totalAppointments },
    { count: appointmentsThisMonth },
    { count: cancelledThisMonth },
  ] = await Promise.all([
    supabase.from('shops').select('*', { count: 'exact', head: true }),
    supabase.from('shops').select('*', { count: 'exact', head: true }).eq('is_active', true),
    supabase.from('appointments').select('*', { count: 'exact', head: true }),
    supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .gte('created_at', startOfMonth.toISOString()),
    supabase
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'cancelled')
      .gte('created_at', startOfMonth.toISOString()),
  ])

  const stats = [
    { label: 'Total shops', value: totalShops ?? 0 },
    { label: 'Active shops', value: activeShops ?? 0 },
    { label: 'Total appointments (all time)', value: totalAppointments ?? 0 },
    { label: 'Appointments this month', value: appointmentsThisMonth ?? 0 },
    { label: 'Cancelled this month', value: cancelledThisMonth ?? 0 },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Overview</h2>
        <p className="text-sm text-neutral-500">A snapshot across every shop renting the app.</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-neutral-200 rounded-lg p-5"
          >
            <p className="text-2xl font-semibold text-neutral-900">{stat.value}</p>
            <p className="text-sm text-neutral-500 mt-1">{stat.label}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
