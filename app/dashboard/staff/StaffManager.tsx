'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'

type Staff = { id: string; name: string; is_active: boolean }

export default function StaffManager({
  shopId,
  initialStaff,
}: {
  shopId: string
  initialStaff: Staff[]
}) {
  const supabase = createClient()
  const [staff, setStaff] = useState<Staff[]>(initialStaff)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function addStaff(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return
    setSaving(true)

    const { data, error } = await supabase
      .from('staff')
      .insert({ shop_id: shopId, name: name.trim() })
      .select('id, name, is_active')
      .single()

    if (error || !data) {
      setError('Could not add barber. Try again.')
      setSaving(false)
      return
    }

    setStaff((prev) => [...prev, data])
    setName('')
    setSaving(false)
  }

  async function toggleActive(id: string, current: boolean) {
    const { error } = await supabase.from('staff').update({ is_active: !current }).eq('id', id)
    if (error) {
      setError('Could not update barber.')
      return
    }
    setStaff((prev) => prev.map((s) => (s.id === id ? { ...s, is_active: !current } : s)))
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Staff</h2>
        <p className="text-sm text-neutral-500">
          Barbers who show up in your booking page. Deactivate someone instead of deleting
          them if they have past appointments on file.
        </p>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
          {error}
        </div>
      )}

      <form onSubmit={addStaff} className="flex gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Barber's name"
          className="flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={saving}
          className="bg-neutral-900 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
        >
          Add
        </button>
      </form>

      <div className="space-y-2">
        {staff.length === 0 && (
          <p className="text-sm text-neutral-400">No barbers added yet.</p>
        )}
        {staff.map((s) => (
          <div
            key={s.id}
            className="bg-white border border-neutral-200 rounded-lg px-4 py-3 flex items-center justify-between"
          >
            <span className={`text-sm ${s.is_active ? 'text-neutral-900' : 'text-neutral-400 line-through'}`}>
              {s.name}
            </span>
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
