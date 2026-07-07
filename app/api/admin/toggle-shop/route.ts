import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'

export async function POST(request: Request) {
  // Verify the caller is actually a logged-in admin before doing anything
  // privileged. Never trust the client — always re-check here.
  const supabase = createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Not authenticated.' }, { status: 401 })
  }

  const { data: adminRow } = await supabase
    .from('admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!adminRow) {
    return NextResponse.json({ error: 'Not authorized.' }, { status: 403 })
  }

  const { shopId, isActive } = await request.json()
  if (!shopId || typeof isActive !== 'boolean') {
    return NextResponse.json({ error: 'Missing shopId or isActive.' }, { status: 400 })
  }

  const adminClient = createAdminClient()
  const { error } = await adminClient.from('shops').update({ is_active: isActive }).eq('id', shopId)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({ success: true })
}
