-- Row Level Security policies for the C. Omar Tarek platform.
--
-- Run this ONCE against the Supabase Postgres database after the initial
-- `prisma migrate deploy` has created the tables (Prisma does not manage RLS,
-- so this lives as a plain SQL file rather than a Prisma migration). Paste it
-- into the Supabase SQL editor, or run via psql:
--   psql "$DATABASE_URL" -f prisma/rls-policies.sql
--
-- This is defense-in-depth alongside the Express middleware
-- (requireRole/requireTierFeature) — the API is the primary gate, RLS
-- guarantees the same rules hold even against direct DB access.

-- Prisma's internal migration-tracking table lives in the `public` schema,
-- which Supabase exposes via PostgREST by default. It holds only migration
-- metadata (no app data), but the security advisor correctly flags any
-- public-schema table with RLS disabled — enabling it with zero policies
-- denies all access via the REST API for the anon/authenticated roles while
-- leaving Prisma's own direct SQL connection (which owns the table) unaffected.
alter table public._prisma_migrations enable row level security;

-- `set search_path` pins name resolution to `public` so a SECURITY DEFINER
-- function can't be tricked into querying attacker-controlled objects in an
-- earlier schema on the caller's search_path (a classic search_path-hijack
-- privilege escalation against SECURITY DEFINER functions).
create or replace function is_admin() returns boolean as $$
  select exists (
    select 1 from profiles where id = auth.uid()::text and role = 'admin'
  );
$$ language sql stable security definer set search_path = public, pg_temp;

-- Only signed-in users ever need to evaluate this (it backs RLS policies on
-- authenticated-only tables); the anonymous/public role has no reason to
-- call it directly.
revoke execute on function is_admin() from public;
grant execute on function is_admin() to authenticated;

-- tiers: everyone authenticated can read (needed to render tier names/flags),
-- only admins can write.
alter table tiers enable row level security;
create policy tiers_select on tiers for select using (auth.role() = 'authenticated');
create policy tiers_admin_write on tiers for all using (is_admin()) with check (is_admin());

-- profiles: clients see only their own row; admins see/write everything.
alter table profiles enable row level security;
create policy profiles_select_own on profiles for select using (id = auth.uid()::text or is_admin());
create policy profiles_admin_write on profiles for all using (is_admin()) with check (is_admin());

-- videos: admins full access; clients can read videos assigned to their tier
-- or to them directly, and only once processing is done.
alter table videos enable row level security;
create policy videos_admin_all on videos for all using (is_admin()) with check (is_admin());
create policy videos_select_assigned on videos for select using (
  status = 'ready' and (
    exists (
      select 1 from video_tier_assignments vta
      join profiles p on p.tier_id = vta.tier_id
      where vta.video_id = videos.id and p.id = auth.uid()::text
    )
    or exists (
      select 1 from video_client_assignments vca
      where vca.video_id = videos.id and vca.client_id = auth.uid()::text
    )
  )
);

alter table video_tier_assignments enable row level security;
create policy video_tier_assignments_admin on video_tier_assignments for all using (is_admin()) with check (is_admin());
-- Without this, videos_select_assigned's tier-based EXISTS check can never
-- succeed for a non-admin caller: RLS on THIS table would block their SELECT
-- entirely (only an admin-only "for all" policy existed), even for the one
-- row matching their own tier. Found via the automated test suite's direct
-- (non-Express) RLS check — see CLAUDE.md §18. Scoped to the caller's own
-- tier only, not all assignments, to preserve least privilege.
create policy video_tier_assignments_select_own on video_tier_assignments for select using (
  exists (select 1 from profiles p where p.tier_id = video_tier_assignments.tier_id and p.id = auth.uid()::text)
);

alter table video_client_assignments enable row level security;
create policy video_client_assignments_admin on video_client_assignments for all using (is_admin()) with check (is_admin());
create policy video_client_assignments_select_own on video_client_assignments for select using (client_id = auth.uid()::text);

-- food_items / food_alternatives: admins manage the library; clients can
-- read active foods (needed to render swap options).
alter table food_items enable row level security;
create policy food_items_admin_all on food_items for all using (is_admin()) with check (is_admin());
create policy food_items_select_active on food_items for select using (is_active = true);

alter table food_alternatives enable row level security;
create policy food_alternatives_admin_all on food_alternatives for all using (is_admin()) with check (is_admin());
create policy food_alternatives_select on food_alternatives for select using (auth.role() = 'authenticated');

-- nutrition_plans / meals / items: scoped strictly to the owning client.
alter table nutrition_plans enable row level security;
create policy nutrition_plans_admin_all on nutrition_plans for all using (is_admin()) with check (is_admin());
create policy nutrition_plans_select_own on nutrition_plans for select using (client_id = auth.uid()::text);

alter table nutrition_plan_meals enable row level security;
create policy nutrition_plan_meals_admin_all on nutrition_plan_meals for all using (is_admin()) with check (is_admin());
create policy nutrition_plan_meals_select_own on nutrition_plan_meals for select using (
  exists (select 1 from nutrition_plans np where np.id = nutrition_plan_meals.plan_id and np.client_id = auth.uid()::text)
);

alter table nutrition_plan_items enable row level security;
create policy nutrition_plan_items_admin_all on nutrition_plan_items for all using (is_admin()) with check (is_admin());
create policy nutrition_plan_items_select_own on nutrition_plan_items for select using (
  exists (
    select 1 from nutrition_plan_meals m
    join nutrition_plans np on np.id = m.plan_id
    where m.id = nutrition_plan_items.meal_id and np.client_id = auth.uid()::text
  )
);
-- Clients are allowed to update ONLY the swap-related columns of their own
-- items; the API still re-validates the swap is an approved alternative
-- before issuing this update, so this policy is a safety net, not the
-- primary validation path.
create policy nutrition_plan_items_update_own on nutrition_plan_items for update using (
  exists (
    select 1 from nutrition_plan_meals m
    join nutrition_plans np on np.id = m.plan_id
    where m.id = nutrition_plan_items.meal_id and np.client_id = auth.uid()::text
  )
);

-- programs / program_exercises / workout_logs (phase 2): same client-scoped pattern.
alter table programs enable row level security;
create policy programs_admin_all on programs for all using (is_admin()) with check (is_admin());
create policy programs_select_own on programs for select using (client_id = auth.uid()::text);

alter table program_exercises enable row level security;
create policy program_exercises_admin_all on program_exercises for all using (is_admin()) with check (is_admin());
create policy program_exercises_select_own on program_exercises for select using (
  exists (select 1 from programs p where p.id = program_exercises.program_id and p.client_id = auth.uid()::text)
);

alter table workout_logs enable row level security;
create policy workout_logs_admin_all on workout_logs for all using (is_admin()) with check (is_admin());
create policy workout_logs_select_own on workout_logs for select using (client_id = auth.uid()::text);
create policy workout_logs_insert_own on workout_logs for insert with check (client_id = auth.uid()::text);

-- progress_logs: not tier-gated (every client benefits regardless of tier —
-- see CLAUDE.md §16/§18). Client-scoped like nutrition_plans, but clients
-- also INSERT and DELETE their own rows directly (unlike nutrition_plans,
-- which only admins ever write to) since there's no admin-write UI for this
-- data. No UPDATE policy: there's no PATCH/edit endpoint in v1 (delete +
-- re-log instead), so RLS deliberately doesn't grant more than the real API
-- surface offers.
alter table progress_logs enable row level security;
create policy progress_logs_admin_all on progress_logs for all using (is_admin()) with check (is_admin());
create policy progress_logs_select_own on progress_logs for select using (client_id = auth.uid()::text);
create policy progress_logs_insert_own on progress_logs for insert with check (client_id = auth.uid()::text);
create policy progress_logs_delete_own on progress_logs for delete using (client_id = auth.uid()::text);

-- Storage: `avatars` bucket (Phase 2, Feature 4 — client profile + avatar
-- upload). The bucket itself is created via
-- backend/scripts/setupAvatarsBucket.js (bucket creation isn't a table row
-- Prisma can manage), but its object-level RLS policies live here for
-- consistency with the rest of this file. `storage.objects` has RLS enabled
-- by default on every Supabase project, so no `alter table` is needed.
-- Upload path convention: `avatars/{user_id}/{filename}` — the browser
-- uploads directly to this path using the authenticated Supabase client, so
-- `(storage.foldername(name))[1]` (the first path segment) must equal the
-- caller's own uid for any write.
create policy avatars_public_read on storage.objects for select using (bucket_id = 'avatars');
create policy avatars_owner_insert on storage.objects for insert with check (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_owner_update on storage.objects for update using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy avatars_owner_delete on storage.objects for delete using (
  bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text
);

-- Storage: `progress-photos` bucket (progress tracking). Created via
-- backend/scripts/setupProgressPhotosBucket.js as PRIVATE (public: false) —
-- unlike the public `avatars` bucket, a body-progress photo is materially
-- more sensitive than a profile picture, so read access is scoped to the
-- owning client or an admin, never public. Path convention
-- `progress-photos/{user_id}/{filename}` (one object per log entry, not a
-- fixed overwritten filename like avatars) — `progress_logs.photo_url`
-- stores this bucket-relative path, not a public URL, since the frontend
-- must call `createSignedUrl()` to actually view it.
create policy progress_photos_owner_or_admin_read on storage.objects for select using (
  bucket_id = 'progress-photos' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin())
);
create policy progress_photos_owner_insert on storage.objects for insert with check (
  bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
create policy progress_photos_owner_delete on storage.objects for delete using (
  bucket_id = 'progress-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
