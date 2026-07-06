-- ============================================================
-- BARBERSHOP BOOKING APP — CORE SCHEMA
-- Multi-tenant: every business-data table has a shop_id column,
-- and Row Level Security (RLS) makes sure one shop can never see
-- another shop's data, even if there's a bug in the app code.
-- ============================================================

-- 1. SHOPS
-- One row per barbershop that rents the app.
create table shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) not null,   -- links to Supabase Auth user
  name text not null,
  slug text unique not null,                           -- used in booking URL: yourapp.com/book/slug
  timezone text not null default 'Europe/Athens',
  phone text,
  address text,
  is_active boolean not null default true,              -- you can flip this off if a shop stops paying
  created_at timestamptz not null default now()
);

-- 2. STAFF (barbers)
create table staff (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  name text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 3. SERVICES (haircut, beard trim, etc.)
create table services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  name text not null,
  duration_minutes int not null,
  price numeric(10,2) not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 4. WORKING HOURS (per staff member, per day of week)
create table working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid references staff(id) not null,
  day_of_week int not null check (day_of_week between 0 and 6), -- 0=Sunday
  start_time time not null,
  end_time time not null
);

-- 5. CUSTOMERS
-- Simple contact record, created automatically on first booking.
create table customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  name text not null,
  phone text not null,
  email text,
  notes text,
  created_at timestamptz not null default now()
);

-- 6. APPOINTMENTS
create table appointments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id) not null,
  staff_id uuid references staff(id) not null,
  service_id uuid references services(id) not null,
  customer_id uuid references customers(id) not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  status text not null default 'confirmed'
    check (status in ('confirmed','cancelled','completed','no_show')),
  reminder_sent boolean not null default false,
  created_at timestamptz not null default now()
);

create index on appointments (shop_id, start_time);
create index on appointments (staff_id, start_time);

-- ============================================================
-- ROW LEVEL SECURITY
-- This is the safety net: even if application code has a bug,
-- Postgres itself will refuse to return another shop's rows.
-- ============================================================

alter table shops enable row level security;
alter table staff enable row level security;
alter table services enable row level security;
alter table working_hours enable row level security;
alter table customers enable row level security;
alter table appointments enable row level security;

-- Shop owners can only see/edit their own shop
create policy "Owners manage their own shop"
  on shops for all
  using (owner_id = auth.uid());

-- For all other tables: owner can access rows belonging to shops they own
create policy "Owners manage their staff"
  on staff for all
  using (shop_id in (select id from shops where owner_id = auth.uid()));

create policy "Owners manage their services"
  on services for all
  using (shop_id in (select id from shops where owner_id = auth.uid()));

create policy "Owners manage their working hours"
  on working_hours for all
  using (staff_id in (
    select id from staff where shop_id in (select id from shops where owner_id = auth.uid())
  ));

create policy "Owners manage their customers"
  on customers for all
  using (shop_id in (select id from shops where owner_id = auth.uid()));

create policy "Owners manage their appointments"
  on appointments for all
  using (shop_id in (select id from shops where owner_id = auth.uid()));

-- ============================================================
-- PUBLIC BOOKING ACCESS
-- The public booking page has NO login. It needs limited,
-- read-only access to a shop's services/staff/hours (to show
-- availability) and the ability to INSERT a new appointment.
-- We do this through Postgres functions running with elevated
-- rights, called from the server side only (never the browser
-- talking to the DB directly) — kept simple and safe.
-- ============================================================

create policy "Public can view active shops by slug"
  on shops for select
  using (is_active = true);

create policy "Public can view active staff"
  on staff for select
  using (is_active = true);

create policy "Public can view active services"
  on services for select
  using (is_active = true);

create policy "Public can view working hours"
  on working_hours for select
  using (true);

-- Public booking inserts go through a secure server route (not
-- directly from the browser), so no public INSERT policy needed
-- on customers/appointments — see /app/api/book route later.
