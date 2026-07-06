import { Resend } from 'resend'

type ConfirmationInput = {
  name: string
  phone: string
  email?: string
  serviceName: string
  startTime: Date
}

// Sends an email confirmation right after booking. SMS confirmation can be
// added the same way using the Twilio client (see sendSmsReminder below) —
// kept separate so you can turn SMS on later without touching this file.
export async function sendBookingConfirmation({
  name,
  email,
  serviceName,
  startTime,
}: ConfirmationInput) {
  if (!email) return // no email provided, nothing to send
  if (!process.env.RESEND_API_KEY) return // email not configured yet, skip silently

  const resend = new Resend(process.env.RESEND_API_KEY)

  const formatted = startTime.toLocaleString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })

  await resend.emails.send({
    from: 'Bookings <onboarding@resend.dev>', // swap for a verified domain later
    to: email,
    subject: `Appointment confirmed — ${formatted}`,
    html: `
      <p>Hi ${name},</p>
      <p>Your <strong>${serviceName}</strong> appointment is confirmed for:</p>
      <p><strong>${formatted}</strong></p>
      <p>See you then!</p>
    `,
  })
}

// SMS reminder — wired up but only called once TWILIO_* env vars are set.
// Kept as a separate function so the reminder cron job (next step) can call
// it independently of the confirmation email above.
export async function sendSmsReminder(phone: string, message: string) {
  if (!process.env.TWILIO_ACCOUNT_SID) return // SMS not configured yet, skip silently

  const twilio = require('twilio')(
    process.env.TWILIO_ACCOUNT_SID,
    process.env.TWILIO_AUTH_TOKEN
  )

  await twilio.messages.create({
    body: message,
    from: process.env.TWILIO_PHONE_NUMBER,
    to: phone,
  })
}
