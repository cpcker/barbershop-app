import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

export async function POST(request: Request) {
  let body: Record<string, unknown>
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const { shopId, staffId, serviceId, date, time, name, phone } = body
  if (
    typeof shopId !== 'string' || !UUID.test(shopId) ||
    typeof staffId !== 'string' || !UUID.test(staffId) ||
    typeof serviceId !== 'string' || !UUID.test(serviceId) ||
    typeof date !== 'string' || !DATE.test(date) ||
    typeof time !== 'string' || !TIME.test(time) ||
    typeof name !== 'string' || !name.trim() || name.length > 120 ||
    typeof phone !== 'string' || !phone.trim() || phone.length > 32
  ) return NextResponse.json({ error: 'Please provide valid appointment details.' }, { status: 400 })

  const parsedDate = new Date(`${date}T00:00:00.000Z`)\n  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {\n    return NextResponse.json({ error: 'Please provide a valid date.' }, { status: 400 })\n  }\n\n  const sessionClient = createClient()
  const { data: { user } } = await sessionClient.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })

  const { data: shop } = await sessionClient
    .from('shops')
    .select('id')
    .eq('id', shopId)
    .eq('owner_id', user.id)
    .eq('is_active', true)
    .maybeSingle()

  if (!shop) return NextResponse.json({ error: 'Business not found.' }, { status: 404 })

  const admin = createAdminClient()
  const { data, error } = await admin.rpc('create_public_appointment', {
    p_shop_id: shopId,
    p_staff_id: staffId,
    p_service_id: serviceId,
    p_date: date,
    p_time: time,
    p_name: name.trim(),
    p_phone: phone.trim(),
    p_email: null,
  })

  if (error) {
    const message = error.message || ''
    if (message.includes('BOOKING_CONFLICT')) {
      return NextResponse.json({ error: 'That time slot is already taken.' }, { status: 409 })
    }
    if (message.includes('BOOKING_UNAVAILABLE')) {
      return NextResponse.json({ error: 'Outside the staff member’s working hours.' }, { status: 409 })
    }
    if (message.includes('BOOKING_INVALID')) {
      return NextResponse.json({ error: 'Please check the selected staff, service and time.' }, { status: 400 })
    }
    console.error('Walk-in appointment creation failed:', error)
    return NextResponse.json({ error: 'Could not create appointment.' }, { status: 500 })
  }

  return NextResponse.json({ success: true, appointmentId: data?.appointment_id }, { status: 201 })
}
