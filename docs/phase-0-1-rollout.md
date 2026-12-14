# Phase 0–1 rollout: safe staging and booking hardening

## Phase 0 — staging checklist

1. Create a separate staging Supabase project. Do not reuse production.
2. Create a fresh production database backup and verify that it is recoverable before any production migration.
3. Apply the baseline schema to staging if empty, or compare staging with production first.
4. Configure a separate Vercel Preview environment connected only to staging:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_SECRET_KEY`
   - `CRON_SECRET`
   - Optional email: `RESEND_API_KEY`
   - Optional SMS: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`
5. Deploy this branch as a Preview deployment and verify it uses staging credentials.
6. Confirm the GitHub Actions CI workflow passes.

## Apply the Phase 1 migration

Run `supabase/migrations/003_phase1_secure_booking.sql` in the **staging** Supabase SQL Editor after the baseline schema exists.

The migration:
- removes broad anonymous SELECT policies on shops, staff, services and working hours;
- exposes only selected public business, staff and service columns through read-only views;
- creates a service-role-only rate limiter;
- creates a transactional booking function that validates business/staff/service relationships, timezone, future date and staff overlap;
- serializes bookings for the same staff member to prevent simultaneous double booking;
- creates/reuses the customer and inserts the appointment in one transaction.

The public booking API and authenticated dashboard walk-in API use the same database function.

## Staging acceptance tests

Use disposable tenants and customer data. Do not test by changing production rows.

- [ ] Anonymous users can read active public business, staff and service fields through the views.
- [ ] Anonymous users cannot read base-table customer, appointment or working-hours data.
- [ ] Public views expose no owner IDs, customer data, notes or appointment records.
- [ ] A service ID from another business is rejected.
- [ ] A staff ID from another business is rejected.
- [ ] Inactive business, staff or service cannot be booked.
- [ ] For staff with configured working-hour rows, bookings outside those hours are rejected.
- [ ] Staff with no working-hour rows retain legacy booking behavior until schedule configuration ships.
- [ ] A booking in the past is rejected.
- [ ] An overlapping confirmed appointment is rejected.
- [ ] Two concurrent requests for the same staff/time produce exactly one confirmed appointment.
- [ ] Customer and appointment writes roll back together if appointment insertion fails.
- [ ] Walk-in booking requires a logged-in owner of the selected business.
- [ ] Walk-in booking uses the same conflict and configured-hours checks as public booking.
- [ ] More than eight booking attempts in ten minutes from one client are rate-limited.
- [ ] SMS is not marked sent when Twilio is unconfigured or delivery/update fails.
- [ ] Existing dashboard, cancellation and customer views continue working.
- [ ] Existing appointments and customers remain unchanged after migration.

## Known limits / next work

- The existing app has no UI for configuring staff working hours. Where no working-hour rows exist, legacy booking behavior is preserved; configured schedules are enforced. A schedule-management UI is required before strict hours can be guaranteed for every staff member.
- There is no staff-to-service assignment table, business opening hours, staff leave, booking exceptions, or room/equipment resources yet.
- Customers still choose a manual date/time; calculated availability slots are a follow-up.
- Email confirmation requires Resend configuration. SMS confirmation is not sent at booking time.
- Vercel Cron is currently daily; reminder timing and timezone-aware scheduling need improvement before reminders are sold as a guaranteed service.
- Rate limiting is database-backed and should later be supplemented with edge/WAF protection and monitoring.
- The migration is intended to be applied once. Do not run it in production until staging tests pass and a recoverable backup is verified.

## Rollback

Do not blindly reverse this migration after bookings have been created through it. If staging acceptance fails, disable the Preview deployment and restore staging from its pre-migration backup. Prepare and review a specific rollback migration before any production rollout.
