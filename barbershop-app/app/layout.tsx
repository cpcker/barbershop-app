import './globals.css'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Barbershop Booking',
  description: 'Book your next haircut in seconds.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  )
}
