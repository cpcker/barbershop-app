'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-client'

type Shop = { id: string; name: string; slug: string }
type Staff = { id: string; name: string }
type Service = { id: string; name: string; duration_minutes: number; price: number }

export default function BookingPage({ params }: { params: { slug: string } }) {
  const supabase = createClient()

  const [shop, setShop] = useState<Shop | null>(null)
  const [staff, setStaff] = useState<Staff[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  // form state
  const [selectedStaff, setSelectedStaff] = useState('')
  const [selectedService, setSelectedService] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      const { data: shopData } = await supabase
        .from('public_booking_shops')
        .select('id, name, slug')
        .eq('slug', params.slug)
        .eq('is_active', true)
        .single()

      if (!shopData) {
        setNotFound(true)
        setLoading(false)
        return
      }
      setShop(shopData)

      const [{ data: staffData }, { data: serviceData }] = await Promise.all([
        supabase.from('public_booking_staff').select('id, name').eq('shop_id', shopData.id).eq('is_active', true),
        supabase
          .from('public_booking_services')
          .select('id, name, duration_minutes, price')
          .eq('shop_id', shopData.id)
          .eq('is_active', true),
      ])

      setStaff(staffData ?? [])
      setServices(serviceData ?? [])
      setLoading(false)
    }
    load()
  }, [params.slug])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    const res = await fetch('/api/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        shopId: shop?.id,
        staffId: selectedStaff,
        serviceId: selectedService,
        date,
        time,
        name,
        phone,
        email,
      }),
    })

    const result = await res.json()

    if (!res.ok) {
      setError(result.error ?? 'Something went wrong. Please try a different time.')
      setSubmitting(false)
      return
    }

    setConfirmed(true)
    setSubmitting(false)
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-neutral-400">Loading...</div>
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center text-neutral-500">
        This booking page doesn't exist.
      </div>
    )
  }

  if (confirmed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
        <div className="text-center max-w-sm space-y-3">
          <h1 className="text-xl font-semibold text-neutral-900">You're booked!</h1>
          <p className="text-neutral-500">
            Your appointment has been successfully confirmed. See you soon at {shop?.name}.
          </p>
        </div>
      </div>
    )
  }

  const today = new Date().toISOString().split('T')[0]

  return (
    <div className="min-h-screen bg-neutral-50 px-4 py-10">
      <form
        onSubmit={handleSubmit}
        className="max-w-md mx-auto bg-white rounded-xl shadow-sm border border-neutral-200 p-8 space-y-5"
      >
        <div>
          <h1 className="text-xl font-semibold text-neutral-900">{shop?.name}</h1>
          <p className="text-sm text-neutral-500 mt-1">Book your appointment</p>
        </div>

        {error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Service</label>
          <select
            required
            value={selectedService}
            onChange={(e) => setSelectedService(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Choose a service</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — {s.duration_minutes} min — €{s.price}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Barber</label>
          <select
            required
            value={selectedStaff}
            onChange={(e) => setSelectedStaff(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          >
            <option value="">Choose a barber</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">Date</label>
            <input
              type="date"
              required
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-medium text-neutral-700">Time</label>
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <hr className="border-neutral-100" />

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Your name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Phone</label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="For SMS reminders"
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label className="text-sm font-medium text-neutral-700">Email (optional)</label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border border-neutral-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-neutral-900 text-white rounded-md py-2 text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
        >
          {submitting ? 'Booking...' : 'Confirm booking'}
        </button>
      </form>
    </div>
  )
}
