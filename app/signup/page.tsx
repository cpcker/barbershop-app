'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'

// Turns "Mike's Barbershop" into "mikes-barbershop" for the booking URL
function slugify(name: string) {
  const slug = name
    .normalize('NFKC')
    .toLowerCase()
    .trim()
    .replace(/[^\\p{L}\\p{N}]+/gu, '-')
    .replace(/(^-|-$)/g, '')

  return slug || `business-${Date.now()}`
}use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'

// Turns "Mike's Barbershop" into "mikes-barbershop" for the booking URL
function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export default function SignupPage() {
  const router = useRouter()
  const supabase = createClient()

  const [shopName, setShopName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    // Step 1: create the login account
    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    })

    if (authError || !authData.user) {
      setError(authError?.message ?? 'Something went wrong creating your account.')
      setLoading(false)
      return
    }

    // Step 2: create their shop, linked to the new account
    const slug = slugify(shopName)
    const { error: shopError } = await supabase.from('shops').insert({
      owner_id: authData.user.id,
      name: shopName,
      slug,
    })

    if (shopError) {
      setError(
        shopError.message.includes('duplicate')
          ? 'That shop name is already taken, try a different one.'
          : shopError.message
      )
      setLoading(false)
      return
    }

    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-xl shadow-sm border border-neutral-200 p-8 space-y-5"
      >
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">Set up your shop</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Create your account and booking page in one step.
          </p>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Shop name</label>
          <input
            type="text"
            required
            value={shopName}
            onChange={(e) => setShopName(e.target.value)}
            placeholder="Mike's Barbershop"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Password</label>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-neutral-900"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-neutral-900 text-white rounded-md py-2 text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
        >
          {loading ? 'Creating your shop...' : 'Create shop'}
        </button>

        <p className="text-sm text-neutral-500 text-center">
          Already have an account?{' '}
          <a href="/login" className="text-neutral-900 font-medium underline">
            Log in
          </a>
        </p>
      </form>
    </div>
  )
}
