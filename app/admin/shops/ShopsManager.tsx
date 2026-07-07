'use client'

import { useState } from 'react'

type Shop = {
  id: string
  name: string
  slug: string
  is_active: boolean
  ownerEmail: string
  appointmentCount: number
  created_at: string
}

export default function ShopsManager({ initialShops }: { initialShops: Shop[] }) {
  const [shops, setShops] = useState<Shop[]>(initialShops)
  const [error, setError] = useState<string | null>(null)

  async function toggleShop(shopId: string, current: boolean) {
    const label = current ? 'deactivate' : 'reactivate'
    if (!confirm(`Are you sure you want to ${label} this shop? ${current ? 'Their booking page will stop working immediately.' : ''}`)) {
      return
    }

    const res = await fetch('/api/admin/toggle-shop', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shopId, isActive: !current }),
    })

    if (!res.ok) {
      setError('Could not update shop status.')
      return
    }

    setShops((prev) =>
      prev.map((s) => (s.id === shopId ? { ...s, is_active: !current } : s))
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Shops</h2>
        <p className="text-sm text-neutral-500">
          Every shop renting the app. Deactivate a shop if they stop paying — their booking
          page and dashboard access will be disabled immediately, but their data stays intact.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
          {error}
        </div>
      )}

      <div className="space-y-2">
        {shops.length === 0 && <p className="text-sm text-neutral-400">No shops yet.</p>}
        {shops.map((shop) => (
          <div
            key={shop.id}
            className="bg-white border border-neutral-200 rounded-lg px-5 py-4 flex items-center justify-between"
          >
            <div>
              <p className="font-medium text-neutral-900">
                {shop.name}{' '}
                <span className="text-neutral-400 font-normal text-sm">/{shop.slug}</span>
              </p>
              <p className="text-sm text-neutral-500">
                {shop.ownerEmail} · {shop.appointmentCount} appointments · joined{' '}
                {new Date(shop.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs uppercase tracking-wide px-2 py-1 rounded ${
                  shop.is_active ? 'bg-green-50 text-green-600' : 'bg-red-50 text-red-500'
                }`}
              >
                {shop.is_active ? 'Active' : 'Deactivated'}
              </span>
              <button
                onClick={() => toggleShop(shop.id, shop.is_active)}
                className="text-xs font-medium text-neutral-500 hover:text-neutral-900 underline"
              >
                {shop.is_active ? 'Deactivate' : 'Reactivate'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
