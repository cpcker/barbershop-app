-- Marks specific users as super-admins (you, the app owner) — separate from
-- shop owners, who only ever see their own shop.
create table admins (
  user_id uuid primary key references auth.users(id),
  created_at timestamptz not null default now()
);

alter table admins enable row level security;

-- A user can check whether THEY are an admin, but can't see who else is.
create policy "Users can check their own admin status"
  on admins for select
  using (user_id = auth.uid());

-- Note: there's deliberately no INSERT/UPDATE/DELETE policy here — admins
-- can only be added directly via the Supabase SQL Editor (by you), never
-- through the app itself. This is intentional: nobody should be able to
-- grant themselves admin access through a bug or exploit.
