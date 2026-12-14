import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase-admin'
import { sendSmsReminder } from '@/lib/notifications'

// This route is called automatically by Vercel Cron (see vercel.json) once
// a day (Vercel's free Hobby plan only allows daily cron jobs — see
// vercel.json). It finds appointments happening in the next 24 hours that
// haven't been reminded yet, texts the customer a "day before" reminder,
// and marks them as reminded so nobody gets double-texted.
export async function GET(request: Request) {
  // Simple protection so randoms on the internet can't trigger this endpoint
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabase = createAdminClient()

  const now = new Date()
  const windowEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000) // next 24 hours

  const { data: appointments, error } = await supabase
    .from('appointments')
    .select('id, start_time, customers(name, phone), services(name), shops(name, timezone)')
    .eq('status', 'confirmed')
    .eq('reminder_sent', false)
    .gte('start_time', now.toISOString())
    .lte('start_time', windowEnd.toISOString())

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  let sent = 0

  for (const appt of appointments ?? []) {
    const customer = (appt as any).customers
    const service = (appt as any).services
    const shop = (appt as any).shops
    if (!customer?.phone) continue

    const dateTime = new Date(appt.start_time).toLocaleString([], {
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: shop?.timezone || 'UTC',
    })

    try {
      const delivered = await sendSmsReminder(
        customer.phone,
        `Reminder: your ${service?.name} appointment at ${shop?.name} is coming up on ${dateTime}. See you soon!`
      )
      if (!delivered) continue

      const { error: updateError } = await supabase
        .from('appointments')
        .update({ reminder_sent: true })
        .eq('id', appt.id)
      if (updateError) throw updateError
      sent++
    } catch (err) {
      console.error(`Failed to remind appointment ${appt.id}:`, err)
    }
  }

  return NextResponse.json({ checked: appointments?.length ?? 0, sent })
}
