# Phase 0–1 rollout: safe staging and booking hardening

## Scope

This branch is additive. It does not rename `shops`, change the production database, or deploy automatically. Review the PR and run the database migration in a staging Supabase project first.

## Phase 0 — staging checklist

1. In Supabase, create a separate staging project (do not reuse production).
2. In the production project, create a fresh database backup / confirm the latest recoverable backup before any migration.
3. Apply the existing baseline schema to staging if the project is empty; otherwise compare the staging schema with the production schema.
4. Configure staging Vercel environment variables separately from production:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `RESEND_API_KEY` (optional for booking confirmation email)
   - `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER` (optional for SMS reminders)
   - `CRON_SECRET`
5. Deploy this branch to a Vercel Preview environment connected only to staging Supabase.
6. Confirm the GitHub Actions CI workflow passes before merging.

## Apply the Phase 1 migration

Run `supabase/migrations/003_phase1_secure_booking.sql` in the **staging** Supabase SQL Editor after the baseline schema is present.

The migration:
- removes broad anonymous SELECT policies on shops, staff, services and working hours;
- exposes only selected public profile/staff/service columns through three read-only views;
- creates a service-role-only rate-limit function;
- creates a transactional booking function that checks active business/staff/service relationships, timezone, future date, staff working hours and staff appointment overlap;
- serializes bookings for the same staff member to prevent simultaneous double booking;
- creates/reuses a customer record and inserts the appointment in one transaction.

The booking API now calls the database function. Dashboard walk-ins use an authenticated server route and the same function.

## Staging acceptance tests

Use disposable test tenants and customers. Do not test by changing production rows.

- [ ] Anonymous user can read active public business, staff and service fields through the views.
- [ ] Anonymous user cannot read base-table customer, appointment, or working-hours data.
- [ ] Public views do not expose owner IDs, customer data, notes, or appointment records.
- [ ] Booking with a service ID from another business is rejected.
- [ ] Booking with a staff ID from another business is rejected.
- [ ] Inactive business, staff, or service cannot be booked.
- [ ] A booking outside staff working hours is rejected.
- [ ] A booking in the past is rejected.
- [ ] A booking that overlaps an existing confirmed appointment is rejected.
- [ ] Two concurrent requests for the same staff/time produce exactly one confirmed appointment.
- [ ] Customer and appointment are both rolled back if appointment insertion fails.
- [ ] Walk-in booking requires a logged-in owner of the selected business.
- [ ] Walk-in booking uses the same conflict and working-hours checks as public booking.
- [ ] More than eight booking attempts in ten minutes from one client are rate-limited.
- [ ] SMS reminder is not marked sent when Twilio is unconfigured or delivery fails.
- [ ] Existing dashboard, appointment cancellation, and customer views still work.
- [ ] Existing bookings and customer records remain unchanged after migration.

## Known scope limits before production

- The existing schema has no staff-to-service assignment table, business opening hours, staff leave, booking exceptions, or room/equipment resources. This first iteration validates the existing per-staff working-hours model only.
- Appointment slot discovery is still manual date/time entry; a calculated availability endpoint is a follow-up.
- Email confirmation remains optional and requires Resend configuration. SMS confirmation is not currently sent at booking time.
- The current Vercel Cron is daily. Reminder timing and timezone-aware scheduling should be improved before selling this as a guaranteed reminder service.
- Rate limiting is database-backed but should later be supplemented with edge/WAF protection and monitoring.
- The migration is intended to be applied once by Supabase migration tooling / SQL Editor. Do not run it against production until staging tests pass and a recoverable backup is verified.

## Rollback

Do not blindly reverse the migration after bookings have been created through it. If staging acceptance fails, disable the Preview deployment and restore the staging database from its pre-migration backup. For production, prepare and review a specific rollback migration after observing the deployed schema and data.
