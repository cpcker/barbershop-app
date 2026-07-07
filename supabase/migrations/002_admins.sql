-- ============================================================
-- ADMINS TABLE — controls who can access the /admin super-admin panel
-- ============================================================

create table admins (
  user_id uuid primary key references auth.users(id),
  created_at timestamptz not null default now()
);

alter table admins enable row level security;

-- A user can only ever check whether THEY are an admin — never list
-- other admins. This is intentionally narrow.
create policy "Users can check their own admin status"
  on admins for select
  using (user_id = auth.uid());

-- No insert/update/delete policy is defined on purpose — nobody can make
-- themselves an admin through the app. You add admins manually via the
-- Supabase Table Editor or SQL Editor only.
