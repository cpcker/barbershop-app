import { Resend } from 'resend'

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] as string))
}

type ConfirmationInput = {
  name: string
  phone: string
  email?: string
  serviceName: string
  startTime: Date
  timeZone: string
}

// Sends an email confirmation right after booking. SMS confirmation can be
// added the same way using the Twilio client (see sendSmsReminder below) —
// kept separate so you can turn SMS on later without touching this file.
export async function sendBookingConfirmation({
  name,
  email,
  serviceName,
  startTime,
  timeZone,
}: ConfirmationInput) {
  if (!email) return // no email provided, nothing to send
  if (!process.env.RESEND_API_KEY) return // email not configured yet, skip silently

  const resend = new Resend(process.env.RESEND_API_KEY)

  const safeName = escapeHtml(name)
  const safeServiceName = escapeHtml(serviceName)
  const formatted = startTime.toLocaleString('en-GB', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  })

  await resend.emails.send({
    from: 'Bookings <onboarding@resend.dev>', // swap for a verified domain later
    to: email,
    subject: `Appointment confirmed — ${formatted}`,
    html: `
      <p>Hi ${safeName},</p>
      <p>Your <strong>${safeServiceName}</strong> appointment is confirmed for:</p>
      <p><strong>${formatted}</strong></p>
      <p>See you then!</p>
    `,
  })
}

// SMS reminder — wired up but only called once TWILIO_* env vars are set.
// Kept as a separate function so the reminder cron job (next step) can call
// it independently of the confirmation email above.
export async function sendSmsReminder(phone: string, message: string): Promise<boolean> {
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_PHONE_NUMBER) {
    return false
  }

  const twilio = require('twilio')(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  )

  await twilio.messages.create({
    body: message,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: phone,
  })
  return true
}
