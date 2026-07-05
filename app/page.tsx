export default function HomePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50 px-4">
      <div className="text-center max-w-md space-y-6">
        <h1 className="text-2xl font-semibold text-neutral-900">
          Barbershop Booking
        </h1>
        <p className="text-neutral-500">
          Simple appointment scheduling for barbershops.
        </p>
        <div className="flex gap-3 justify-center">
          <a
            href="/signup"
            className="bg-neutral-900 text-white rounded-md px-5 py-2 text-sm font-medium hover:bg-neutral-800"
          >
            Set up your shop
          </a>
          <a
            href="/login"
            className="border border-neutral-300 rounded-md px-5 py-2 text-sm font-medium hover:bg-neutral-100"
          >
            Log in
          </a>
        </div>
      </div>
    </div>
  )
}
