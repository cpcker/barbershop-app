import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { createAdminClient } from '@/lib/supabase-admin'
import { sendBookingConfirmation } from '@/lib/notifications'

export const runtime = 'nodejs'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const DATE = /^\d{4}-\d{2}-\d{2}$/
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/

function fail(message: string, status: number) {
  return NextResponse.json({ error: message }, { status })
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') || 0)
  if (contentLength > 8_192) return fail('Request is too large.', 413)

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return fail('Invalid JSON request.', 400)
  }

  const { shopId, staffId, serviceId, date, time, name, phone, email } = body
  if (
    typeof shopId !== 'string' || !UUID.test(shopId) ||
    typeof staffId !== 'string' || !UUID.test(staffId) ||
    typeof serviceId !== 'string' || !UUID.test(serviceId) ||
    typeof date !== 'string' || !DATE.test(date) ||
    typeof time !== 'string' || !TIME.test(time) ||
    typeof name !== 'string' || !name.trim() ||
    typeof phone !== 'string' || !phone.trim() ||
    (email !== undefined && email !== null && typeof email !== 'string')
  ) return fail('Please provide valid booking details.', 400)

  if (name.trim().length > 120 || phone.trim().length > 32 ||
      (typeof email === 'string' && email.length > 254)) {
    return fail('One or more fields are too long.', 400)
  }

  const parsedDate = new Date(`${date}T00:00:00.000Z`)
  if (!Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
    return fail('Please provide a valid date.', 400)
  }

  const ip = request.headers.get('x-real-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  const clientKey = createHash('sha256').update(ip).digest('hex')

  const supabase = createAdminClient()
  const { data: allowed, error: rateError } = await supabase.rpc(
    'consume_public_booking_rate_limit',
    { p_client_key: clientKey, p_limit: 8, p_window_seconds: 600 }
  )

  if (rateError) {
    console.error('Booking rate-limit check failed:', rateError)
    return fail('Booking is temporarily unavailable. Please try again shortly.', 503)
  }
  if (!allowed) return fail('Too many booking attempts. Please wait a few minutes.', 429)

  const { data, error } = await supabase.rpc('create_public_appointment', {
    p_shop_id: shopId,
    p_staff_id: staffId,
    p_service_id: serviceId,
    p_date: date,
    p_time: time,
    p_name: name.trim(),
    p_phone: phone.trim(),
    p_email: typeof email === 'string' ? email.trim() || null : null,
  })

  if (error) {
    const message = error.message || ''
    if (message.includes('BOOKING_CONFLICT')) {
      return fail('That time slot was just taken. Please choose another time.', 409)
    }
    if (message.includes('BOOKING_UNAVAILABLE')) {
      return fail('That time is outside the staff member’s working hours.', 409)
    }
    if (message.includes('BOOKING_NOT_FOUND')) return fail('This business is not accepting bookings.', 404)
    if (message.includes('BOOKING_INVALID')) return fail('Please check your booking details.', 400)
    console.error('Appointment creation failed:', error)
    return fail('Could not complete the booking. Please try again.', 500)
  }

  const appointmentId = data?.appointment_id
  if (!appointmentId) return fail('Could not confirm the booking.', 500)

  const startTime = new Date(data.start_time)
  try {
    await sendBookingConfirmation({
      name: name.trim(),
      phone: phone.trim(),
      email: typeof email === 'string' ? email.trim() : undefined,
      serviceName: data.service_name,
      startTime,
      timeZone: data.timezone,
    })
  } catch (notificationError) {
    // Booking is committed; notification failure must not undo it.
    console.error('Booking confirmation notification failed:', notificationError)
  }

  return NextResponse.json({ success: true, appointmentId }, { status: 201 })
}
