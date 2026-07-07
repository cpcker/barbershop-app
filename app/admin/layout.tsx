import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase-server'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Check the admins table — RLS only lets a user see their OWN row, so
  // this is safe: a regular shop owner querying this will just get nothing.
  const { data: adminRow } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!adminRow) {
    // Not an admin — send them to their normal shop dashboard instead of
    // showing an error, since this is likely just a shop owner poking around.
    redirect('/dashboard')
  }

  const navItems = [
    { href: '/admin', label: 'Overview' },
    { href: '/admin/shops', label: 'Shops' },
  ]

  return (
    <div className="min-h-screen bg-neutral-50">
      <header className="bg-neutral-900 text-white">
        <div className="max-w-5xl mx-auto px-6 py-4">
          <h1 className="text-lg font-semibold">Admin Panel</h1>
        </div>
        <nav className="max-w-5xl mx-auto px-6 flex gap-6">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-sm font-medium text-neutral-300 hover:text-white py-3"
            >
              {item.label}
            </a>
          ))}
        </nav>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  )
}
