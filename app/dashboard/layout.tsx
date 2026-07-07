import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: shop } = await supabase
    .from('shops')
    .select('name, slug, is_active')
    .eq('owner_id', user.id)
    .single()

  if (!shop) redirect('/signup')

  if (!shop.is_active) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="text-center max-w-sm space-y-2">
          <h1 className="text-lg font-semibold text-neutral-900">Account deactivated</h1>
          <p className="text-sm text-neutral-500">
            Your shop's access has been paused. Please contact support to reactivate it.
          </p>
        </div>
      </div>
    )
  }

  const navItems = [
    { href: '/dashboard', label: 'Today' },
    { href: '/dashboard/appointments', label: 'Appointments' },
    { href: '/dashboard/staff', label: 'Staff' },
    { href: '/dashboard/services', label: 'Services' },
  ]

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-neutral-900">{shop.name}</h1>
          <a
            href={`/book/${shop.slug}`}
            target="_blank"
            className="text-sm text-neutral-600 underline"
          >
            View booking page →
          </a>
        </div>
        <nav className="max-w-4xl mx-auto px-6 flex gap-6 -mb-px">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-neutral-600 hover:text-neutral-900 border-b-2 border-transparent hover:border-neutral-900 py-3"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="max-w-4xl mx-auto px-6 py-8">{children}</main>
    </div>
  )
}
