-- Phase 1: secure public booking and narrow public read access.
-- Apply after the existing core schema (supabase/schema.sql).
-- This migration is additive; it does not rename or delete legacy tables.

-- Keep invalid legacy rows from blocking the migration while enforcing
-- these rules for all new/updated rows.
alter table public.services
  add constraint services_duration_positive
  check (duration_minutes > 0) not valid;
alter table public.services
  add constraint services_price_nonnegative
  check (price >= 0) not valid;
alter table public.appointments
  add constraint appointments_positive_interval
  check (end_time > start_time) not valid;

create index if not exists appointments_staff_active_interval_idx
  on public.appointments (staff_id, start_time, end_time)
  where status = 'confirmed';
create index if not exists working_hours_staff_day_idx
  on public.working_hours (staff_id, day_of_week);
create index if not exists customers_shop_phone_idx
  on public.customers (shop_id, phone);

-- Do not expose base tenant tables to anonymous users. The booking page
-- will use the explicitly column-limited views below instead.
drop policy if exists "Public can view active shops by slug" on public.shops;
drop policy if exists "Public can view active staff" on public.staff;
drop policy if exists "Public can view active services" on public.services;
drop policy if exists "Public can view working hours" on public.working_hours;

create or replace view public.public_booking_shops
with (security_barrier = true) as
select id, name, slug, timezone
from public.shops
where is_active = true;

create or replace view public.public_booking_staff
with (security_barrier = true) as
select s.id, s.shop_id, s.name
from public.staff s
join public.shops b on b.id = s.shop_id
where s.is_active = true and b.is_active = true;

create or replace view public.public_booking_services
with (security_barrier = true) as
select s.id, s.shop_id, s.name, s.duration_minutes, s.price
from public.services s
join public.shops b on b.id = s.shop_id
where s.is_active = true and b.is_active = true;

revoke all on public.public_booking_shops from public;
revoke all on public.public_booking_staff from public;
revoke all on public.public_booking_services from public;
grant select on public.public_booking_shops to anon, authenticated;
grant select on public.public_booking_staff to anon, authenticated;
grant select on public.public_booking_services to anon, authenticated;

-- Server-side rate limit buckets. The raw client key/IP is never persisted.
create table if not exists public.public_booking_rate_limits (
  client_hash text not null,
  window_start timestamptz not null,
  request_count integer not null default 0,
  primary key (client_hash, window_start)
);
alter table public.public_booking_rate_limits enable row level security;
revoke all on public.public_booking_rate_limits from public, anon, authenticated;

create or replace function public.consume_public_booking_rate_limit(
  p_client_key text,
  p_limit integer default 8,
  p_window_seconds integer default 600
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_client_key is null or length(p_client_key) = 0
     or p_limit < 1 or p_window_seconds < 1 then
    return false;
  end if;

  v_window_start := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.public_booking_rate_limits (client_hash, window_start, request_count)
  values (md5(p_client_key), v_window_start, 1)
  on conflict (client_hash, window_start)
  do update set request_count = public.public_booking_rate_limits.request_count + 1
  returning request_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_public_booking_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_public_booking_rate_limit(text, integer, integer)
  to service_role;

-- All booking creation (public and staff-entered walk-ins) goes through this
-- single transaction. Advisory locks serialize attempts for the same staff
-- member and customer identity before the overlap check and inserts.
create or replace function public.create_public_appointment(
  p_shop_id uuid,
  p_staff_id uuid,
  p_service_id uuid,
  p_date date,
  p_time time,
  p_name text,
  p_phone text,
  p_email text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_shop public.shops%rowtype;
  v_staff public.staff%rowtype;
  v_service public.services%rowtype;
  v_start_local timestamp without time zone;
  v_end_local timestamp without time zone;
  v_start timestamptz;
  v_end timestamptz;
  v_customer_id uuid;
  v_appointment_id uuid;
  v_has_hours boolean;
begin
  if p_shop_id is null or p_staff_id is null or p_service_id is null
     or p_date is null or p_time is null
     or p_name is null or length(trim(p_name)) = 0
     or p_phone is null or length(trim(p_phone)) = 0 then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: required fields missing';
  end if;

  if length(trim(p_name)) > 120 or length(trim(p_phone)) > 32
     or (p_email is not null and length(trim(p_email)) > 254) then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: field too long';
  end if;

  select * into v_shop
  from public.shops
  where id = p_shop_id and is_active = true;

  if not found then
    raise exception using errcode = 'P0001', message = 'BOOKING_NOT_FOUND: business unavailable';
  end if;

  if not exists (select 1 from pg_timezone_names where name = v_shop.timezone) then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: invalid business timezone';
  end if;

  select * into v_staff
  from public.staff
  where id = p_staff_id and shop_id = p_shop_id and is_active = true;

  if not found then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: staff does not belong to business';
  end if;

  select * into v_service
  from public.services
  where id = p_service_id and shop_id = p_shop_id and is_active = true;

  if not found then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: service does not belong to business';
  end if;

  if v_service.duration_minutes is null
     or v_service.duration_minutes < 5
     or v_service.duration_minutes > 720 then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: unsupported service duration';
  end if;

  v_start_local := p_date + p_time;
  v_end_local := v_start_local + make_interval(mins => v_service.duration_minutes);

  if p_date < (now() at time zone v_shop.timezone)::date
     or v_start_local <= (now() at time zone v_shop.timezone) then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: appointment must be in the future';
  end if;

  if v_end_local::date <> p_date then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: appointment cannot cross midnight';
  end if;

  v_start := v_start_local at time zone v_shop.timezone;
  v_end := v_end_local at time zone v_shop.timezone;

  -- Reject local wall-clock times that do not exist during a DST transition.
  if (v_start at time zone v_shop.timezone) <> v_start_local then
    raise exception using errcode = 'P0001', message = 'BOOKING_INVALID: local time does not exist in business timezone';
  end if;

  -- Serialize bookings for this staff member. This closes the race between
  -- checking for an overlap and inserting the appointment.
  perform pg_advisory_xact_lock(hashtextextended('booking-staff:' || p_staff_id::text, 0));

  -- Legacy compatibility: this repository currently has no UI that configures
  -- working_hours. If a staff member has no schedule rows yet, preserve the
  -- existing booking behavior. Once a schedule exists, enforce it strictly.
  select exists (
    select 1 from public.working_hours wh where wh.staff_id = p_staff_id
  ) into v_has_hours;

  if v_has_hours and not exists (
    select 1
    from public.working_hours wh
    where wh.staff_id = p_staff_id
      and wh.day_of_week = extract(dow from p_date)::integer
      and wh.start_time <= p_time
      and wh.end_time >= v_end_local::time
  ) then
    raise exception using errcode = 'P0001', message = 'BOOKING_UNAVAILABLE: outside staff working hours';
  end if;

  if exists (
    select 1
    from public.appointments a
    where a.staff_id = p_staff_id
      and a.status = 'confirmed'
      and a.start_time < v_end
      and a.end_time > v_start
  ) then
    raise exception using errcode = 'P0001', message = 'BOOKING_CONFLICT: staff slot already taken';
  end if;

  -- Serialize customer lookup/create for the same phone within this business.
  perform pg_advisory_xact_lock(
    hashtextextended('booking-customer:' || p_shop_id::text || ':' || trim(p_phone), 0)
  );

  select id into v_customer_id
  from public.customers
  where shop_id = p_shop_id and phone = trim(p_phone)
  order by created_at asc
  limit 1;

  if v_customer_id is null then
    insert into public.customers (shop_id, name, phone, email)
    values (p_shop_id, trim(p_name), trim(p_phone), nullif(trim(coalesce(p_email, '')), ''))
    returning id into v_customer_id;
  else
    update public.customers
    set name = trim(p_name),
        email = coalesce(nullif(trim(coalesce(p_email, '')), ''), email)
    where id = v_customer_id;
  end if;

  insert into public.appointments (
    shop_id, staff_id, service_id, customer_id, start_time, end_time
  )
  values (
    p_shop_id, p_staff_id, p_service_id, v_customer_id, v_start, v_end
  )
  returning id into v_appointment_id;

  return jsonb_build_object(
    'appointment_id', v_appointment_id,
    'start_time', v_start,
    'service_name', v_service.name,
    'shop_name', v_shop.name,
    'timezone', v_shop.timezone
  );
end;
$$;

revoke all on function public.create_public_appointment(uuid, uuid, uuid, date, time, text, text, text)
  from public, anon, authenticated;
grant execute on function public.create_public_appointment(uuid, uuid, uuid, date, time, text, text, text)
  to service_role;

-- Retention cleanup can be scheduled separately; old rate-limit buckets are
-- harmless but should be pruned periodically in production.
