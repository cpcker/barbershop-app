'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'

type Service = {
  id: string
  name: string
  duration_minutes: number
  price: number
  is_active: boolean
}

export default function ServicesManager({
  shopId,
  initialServices,
}: {
  shopId: string
  initialServices: Service[]
}) {
  const supabase = createClient()
  const [services, setServices] = useState<Service[]>(initialServices)
  const [name, setName] = useState('')
  const [duration, setDuration] = useState('30')
  const [price, setPrice] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function addService(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim() || !duration || !price) return
    setSaving(true)

    const { data, error } = await supabase
      .from('services')
      .insert({
        shop_id: shopId,
        name: name.trim(),
        duration_minutes: parseInt(duration, 10),
        price: parseFloat(price),
      })
      .select('id, name, duration_minutes, price, is_active')
      .single()

    if (error || !data) {
      setError('Could not add service. Try again.')
      setSaving(false)
      return
    }

    setServices((prev) => [...prev, data])
    setName('')
    setDuration('30')
    setPrice('')
    setSaving(false)
  }

  async function toggleActive(id: string, current: boolean) {
    const { error } = await supabase.from('services').update({ is_active: !current }).eq('id', id)
    if (error) {
      setError('Could not update service.')
      return
    }
    setServices((prev) => prev.map((s) => (s.id === id ? { ...s, is_active: !current } : s)))
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Services</h2>
        <p className="text-sm text-neutral-500">
          What customers can book, how long it takes, and the price shown on your booking page.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
          {error}
        </div>
      )}

      <form onSubmit={addService} className="grid grid-cols-4 gap-2 items-end">
        <div className="col-span-2 space-y-1">
          <label className="text-xs font-medium text-neutral-500">Service name</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Haircut"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-neutral-500">Minutes</label>
          <input
            type="number"
            min={5}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-medium text-neutral-500">Price (€)</label>
          <input
            type="number"
            min={0}
            step="0.5"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="col-span-4 bg-neutral-900 text-white rounded-md py-2 text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
        >
          Add service
        </button>
      </form>

      <div className="space-y-2">
        {services.length === 0 && (
          <p className="text-sm text-neutral-400">No services added yet.</p>
        )}
        {services.map((s) => (
          <div
            key={s.id}
            className="bg-white border border-neutral-200 rounded-lg px-4 py-3 flex items-center justify-between"
          >
            <div className={s.is_active ? '' : 'text-neutral-400 line-through'}>
              <span className="text-sm font-medium">{s.name}</span>
              <span className="text-sm text-neutral-500 ml-2">
                {s.duration_minutes} min · €{s.price}
              </span>
            </div>
            <button
              onClick={() => toggleActive(s.id, s.is_active)}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 underline"
            >
              {s.is_active ? 'Deactivate' : 'Reactivate'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
