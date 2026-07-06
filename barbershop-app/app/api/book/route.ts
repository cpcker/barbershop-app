import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { sendBookingConfirmation } from '@/lib/notifications'

export async function POST(request: Request) {
  const body = await request.json()
  const { shopId, staffId, serviceId, date, time, name, phone, email } = body

  if (!shopId || !staffId || !serviceId || !date || !time || !name || !phone) {
    return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 })
  }

  const supabase = createAdminClient()

  // Look up the service to know how long the appointment is
  const { data: service, error: serviceError } = await supabase
    .from('services')
    .select('duration_minutes, name')
    .eq('id', serviceId)
    .single()

  if (serviceError || !service) {
    return NextResponse.json({ error: 'Service not found.' }, { status: 400 })
  }

  const startTime = new Date(`${date}T${time}`)
  const endTime = new Date(startTime.getTime() + service.duration_minutes * 60000)

  // Prevent double-booking: check for any overlapping appointment for this barber
  const { data: conflicts } = await supabase
    .from('appointments')
    .select('id')
    .eq('staff_id', staffId)
    .eq('status', 'confirmed')
    .lt('start_time', endTime.toISOString())
    .gt('end_time', startTime.toISOString())

  if (conflicts && conflicts.length > 0) {
    return NextResponse.json(
      { error: 'That time slot was just taken. Please pick a different time.' },
      { status: 409 }
    )
  }

  // Find or create the customer record (matched by phone number within this shop)
  const { data: existingCustomer } = await supabase
    .from('customers')
    .select('id')
    .eq('shop_id', shopId)
    .eq('phone', phone)
    .maybeSingle()

  let customerId = existingCustomer?.id

  if (!customerId) {
    const { data: newCustomer, error: customerError } = await supabase
      .from('customers')
      .insert({ shop_id: shopId, name, phone, email: email || null })
      .select('id')
      .single()

    if (customerError || !newCustomer) {
      return NextResponse.json({ error: 'Could not save customer info.' }, { status: 500 })
    }
    customerId = newCustomer.id
  }

  // Create the appointment
  const { data: appointment, error: appointmentError } = await supabase
    .from('appointments')
    .insert({
      shop_id: shopId,
      staff_id: staffId,
      service_id: serviceId,
      customer_id: customerId,
      start_time: startTime.toISOString(),
      end_time: endTime.toISOString(),
    })
    .select('id')
    .single()

  if (appointmentError || !appointment) {
    return NextResponse.json({ error: 'Could not save appointment.' }, { status: 500 })
  }

  // Send confirmation (email/SMS) — failures here don't block the booking itself
  try {
    await sendBookingConfirmation({ name, phone, email, serviceName: service.name, startTime })
  } catch (notifyError) {
    console.error('Notification failed:', notifyError)
  }

  return NextResponse.json({ success: true, appointmentId: appointment.id })
}
