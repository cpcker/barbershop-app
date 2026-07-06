'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase-client'

type Appointment = {
  id: string
  start_time: string
  end_time: string
  status: string
  staff_id: string
  service_id: string
  customers: { name: string; phone: string } | null
}
type Staff = { id: string; name: string }
type Service = { id: string; name: string; duration_minutes: number }

export default function AppointmentsManager({
  shopId,
  initialAppointments,
  staff,
  services,
}: {
  shopId: string
  initialAppointments: Appointment[]
  staff: Staff[]
  services: Service[]
}) {
  const supabase = createClient()
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // manual add form state
  const [customerName, setCustomerName] = useState('')
  const [customerPhone, setCustomerPhone] = useState('')
  const [staffId, setStaffId] = useState('')
  const [serviceId, setServiceId] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')

  async function cancelAppointment(id: string) {
    if (!confirm('Cancel this appointment?')) return
    const { error } = await supabase.from('appointments').update({ status: 'cancelled' }).eq('id', id)
    if (error) {
      setError('Could not cancel appointment.')
      return
    }
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, status: 'cancelled' } : a)))
  }

  async function addWalkIn(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaving(true)

    const service = services.find((s) => s.id === serviceId)
    if (!service) {
      setError('Choose a service.')
      setSaving(false)
      return
    }

    const startTime = new Date(`${date}T${time}`)
    const endTime = new Date(startTime.getTime() + service.duration_minutes * 60000)

    // check for overlap for this barber
    const { data: conflicts } = await supabase
      .from('appointments')
      .select('id')
      .eq('staff_id', staffId)
      .eq('status', 'confirmed')
      .lt('start_time', endTime.toISOString())
      .gt('end_time', startTime.toISOString())

    if (conflicts && conflicts.length > 0) {
      setError('That barber already has an appointment at that time.')
      setSaving(false)
      return
    }

    // find or create customer
    let customerId: string | undefined
    const { data: existing } = await supabase
      .from('customers')
      .select('id')
      .eq('shop_id', shopId)
      .eq('phone', customerPhone)
      .maybeSingle()

    if (existing) {
      customerId = existing.id
    } else {
      const { data: created, error: custError } = await supabase
        .from('customers')
        .insert({ shop_id: shopId, name: customerName, phone: customerPhone })
        .select('id')
        .single()
      if (custError || !created) {
        setError('Could not save customer.')
        setSaving(false)
        return
      }
      customerId = created.id
    }

    const { data: newAppt, error: apptError } = await supabase
      .from('appointments')
      .insert({
        shop_id: shopId,
        staff_id: staffId,
        service_id: serviceId,
        customer_id: customerId,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
      })
      .select('id, start_time, end_time, status, staff_id, service_id, customers(name, phone)')
      .single()

    if (apptError || !newAppt) {
      setError('Could not create appointment.')
      setSaving(false)
      return
    }

    setAppointments((prev) => [newAppt as any, ...prev])
    setShowForm(false)
    setCustomerName('')
    setCustomerPhone('')
    setStaffId('')
    setServiceId('')
    setDate('')
    setTime('')
    setSaving(false)
  }

  function staffName(id: string) {
    return staff.find((s) => s.id === id)?.name ?? 'Unknown'
  }
  function serviceName(id: string) {
    return services.find((s) => s.id === id)?.name ?? 'Unknown'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Appointments</h2>
          <p className="text-sm text-neutral-500">All bookings, most recent first.</p>
        </div>
        <button
          onClick={() => setShowForm((v) => !v)}
          className="bg-neutral-900 text-white rounded-md px-4 py-2 text-sm font-medium hover:bg-neutral-800"
        >
          {showForm ? 'Cancel' : '+ Add appointment'}
        </button>
      </div>

      {error && (
        <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-md px-3 py-2">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={addWalkIn} className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              placeholder="Customer name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
            <input
              type="tel"
              required
              placeholder="Phone"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select
              required
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            >
              <option value="">Choose barber</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <select
              required
              value={serviceId}
              onChange={(e) => setServiceId(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            >
              <option value="">Choose service</option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
            <input
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-md border border-neutral-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full bg-neutral-900 text-white rounded-md py-2 text-sm font-medium hover:bg-neutral-800 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save appointment'}
          </button>
        </form>
      )}

      <div className="space-y-2">
        {appointments.length === 0 && (
          <p className="text-sm text-neutral-400">No appointments yet.</p>
        )}
        {appointments.map((appt) => (
          <div
            key={appt.id}
            className="bg-white border border-neutral-200 rounded-lg px-5 py-4 flex items-center justify-between"
          >
            <div>
              <p className="font-medium text-neutral-900">
                {appt.customers?.name ?? 'Unknown'} — {serviceName(appt.service_id)}
              </p>
              <p className="text-sm text-neutral-500">
                with {staffName(appt.staff_id)} ·{' '}
                {new Date(appt.start_time).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span
                className={`text-xs uppercase tracking-wide px-2 py-1 rounded ${
                  appt.status === 'cancelled'
                    ? 'bg-red-50 text-red-500'
                    : appt.status === 'completed'
                    ? 'bg-green-50 text-green-600'
                    : 'bg-neutral-100 text-neutral-500'
                }`}
              >
                {appt.status}
              </span>
              {appt.status === 'confirmed' && (
                <button
                  onClick={() => cancelAppointment(appt.id)}
                  className="text-xs font-medium text-red-500 hover:text-red-700 underline"
                >
                  Cancel
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
