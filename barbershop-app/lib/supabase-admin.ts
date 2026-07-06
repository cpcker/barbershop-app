import { createClient as createSupabaseClient } from '@supabase/supabase-js'

// This client uses the SECRET key and bypasses Row Level Security entirely.
// It must ONLY ever be imported inside app/api/** route files — code that
// runs on the server and is never sent to the browser. Never import this
// in a page component or client component.
export function createAdminClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!
  )
}
