import { createAdminClient } from '@/lib/supabase-admin'
import ShopsManager from './ShopsManager'

export default async function AdminShopsPage() {
  const supabase = createAdminClient()

  const { data: shops } = await supabase
    .from('shops')
    .select('id, name, slug, is_active, owner_id, created_at')
    .order('created_at', { ascending: false })

  // Attach owner email + appointment count for each shop. Done as separate
  // lookups since Supabase can't directly join into auth.users from a
  // regular table query.
  const enrichedShops = await Promise.all(
    (shops ?? []).map(async (shop) => {
      const [{ data: userData }, { count: appointmentCount }] = await Promise.all([
        supabase.auth.admin.getUserById(shop.owner_id),
        supabase
          .from('appointments')
          .select('*', { count: 'exact', head: true })
          .eq('shop_id', shop.id),
      ])

      return {
        ...shop,
        ownerEmail: userData?.user?.email ?? 'Unknown',
        appointmentCount: appointmentCount ?? 0,
      }
    })
  )

  return <ShopsManager initialShops={enrichedShops} />
}
