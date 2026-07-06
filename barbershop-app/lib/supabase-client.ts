import { createBrowserClient } from '@supabase/ssr'

// This client runs in the BROWSER (login forms, signup forms, anything
// interactive). It uses the publishable key only — safe to expose.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  )
}
