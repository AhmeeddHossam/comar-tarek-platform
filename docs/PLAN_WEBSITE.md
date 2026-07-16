# C. Omar Tarek — Website Plan (Backend + Next.js + Admin Dashboard)

## Context

Omar Tarek needs a coaching platform under the "C. Omar Tarek" brand (dark theme, gold/red accents, shield logo — mockup already finalized). There is no self-serve signup: the trainer (admin) manually creates every client account, assigns a tier, and builds their content. Two tiers exist today — **Silver** (training videos only) and **Gold** (training videos + a personalized nutrition plan) — but the tier system must be data-driven so a future tier (e.g. Platinum) can be added without touching code. The standout feature is **nutrition food-swapping**: every food in a client's plan has trainer-approved alternatives (with grams + macros), so a client who dislikes a food can swap it for another trainer-sanctioned option instead of going off-plan.

The project currently has only two empty folders (`website/backend/`, `website/frontend/`) — this is a from-scratch build, not a refactor. Confirmed stack: **Next.js + React + Tailwind** (web), **Node.js + Express + Prisma + Supabase Postgres** (API/DB), **Supabase Auth** (admin-provisioned accounts, JWT sessions, Row Level Security), and **Cloudflare Stream** for tier-gated video.

This document covers the backend (shared by both the website and the mobile app) and the Next.js website/admin dashboard. The Flutter mobile app is planned separately in [`PLAN_MOBILE.md`](./PLAN_MOBILE.md), which references the API and data model defined here rather than duplicating them.

## Why Supabase Auth + RLS (vs. custom JWT)

Supabase issues and refreshes JWTs itself (web via `@supabase/ssr`), so the frontend doesn't need custom refresh-token logic. Clients still can't self-register: account creation happens **only** server-side via `supabase.auth.admin.createUser()` using the service-role key (never exposed to any frontend), called from one Express admin endpoint. Row Level Security policies enforce tier/ownership rules directly in Postgres as defense-in-depth, in addition to Express middleware.

## Data Model (Postgres via Prisma, `public` schema)

- **`tiers`**: `id`, `key` (unique), `name`, `feature_flags jsonb` (`{videos, nutrition, workoutProgram, appointments}`), `sort_order`, `is_active`. All gating reads `tier.feature_flags.<flag>` — never a hardcoded tier name. Adding "Platinum" = inserting one row.
- **`profiles`**: `id` (uuid, same as `auth.users.id`), `role: admin|client`, `tier_id → tiers`, `name`, `phone`, `is_active`.
- **`videos`**: `id`, `title`, `provider: cloudflare_stream|mux`, `provider_asset_id`, `thumbnail_url`, `duration_seconds`, `status: processing|ready|errored`, `visibility: tier|client`, `category`, `tags[]`, `uploaded_by → profiles`.
- **`video_tier_assignments`** (`video_id`, `tier_id`) and **`video_client_assignments`** (`video_id`, `client_id`) — join tables.
- **`food_items`**: `id`, `name`, `serving_size_grams`, `calories`, `protein_g`, `carbs_g`, `fat_g`, `category`, `is_active`, `created_by`.
- **`food_alternatives`** (`food_item_id`, `alternative_food_item_id`) — self-referencing many-to-many defining trainer-approved swaps.
- **`nutrition_plans`**: `id`, `client_id → profiles`, `title`, `is_active`, `created_by`.
- **`nutrition_plan_meals`**: `id`, `plan_id → nutrition_plans`, `name`, `order`.
- **`nutrition_plan_items`**: `id`, `meal_id → nutrition_plan_meals`, `food_item_id`, `original_food_item_id`, `grams`, `swapped_at`, `swapped_by`. Macros are computed at read time as `food_item.macros * (grams / serving_size_grams)` — never denormalized. Swap validation: requested `food_item_id` must exist in `food_alternatives` for `original_food_item_id` (or equal it).
- **`programs` / `program_exercises` / `workout_logs`** (phase 2, modeled now to match the mockup's workout dashboard/detail screens).

Indexes: unique `tiers.key`, `nutrition_plans(client_id, is_active)`, `food_items.is_active`, FK indexes on all join tables.

**Row Level Security** (enabled on every `public` table): an `is_admin()` SQL helper checks `profiles.role` for `auth.uid()`. Policies: admins get full read/write everywhere; clients get `SELECT` only on their own `profiles` row, videos where a matching assignment row exists for their tier/id, and nutrition tables scoped to `client_id = auth.uid()`.

## Backend (`website/backend/`)

```
prisma/
  schema.prisma   // tiers, profiles, videos, video_tier_assignments, video_client_assignments,
                  // food_items, food_alternatives, nutrition_plans, nutrition_plan_meals,
                  // nutrition_plan_items, programs, workout_logs
  migrations/
src/
  config/         env.js, supabaseAdmin.js (service-role client, server-only), streamProvider.js
  middleware/      auth.js (verifies Supabase JWT, loads profile+tier via Prisma), requireRole.js, requireTierFeature.js, errorHandler.js, validate.js
  controllers/     admin.users, admin.videos, admin.foods, admin.nutritionPlans, admin.tiers, client.videos, client.nutrition, client.programs
  services/        video.service.js (Cloudflare upload + signed URLs), nutrition.service.js (macro scaling + swap validation)
  routes/          admin.routes (behind requireRole('admin')), client.routes (behind auth + per-route tier checks)
  app.js, server.js
scripts/          seedTiers.js (Silver/Gold defaults, idempotent upsert), seedAdmin.js (creates first admin via supabase.auth.admin.createUser + profiles row)
```

**Auth flow**: Login happens client-side via the Supabase SDK directly against Supabase Auth (no custom `/api/auth/login`) — the SDK returns and auto-refreshes a JWT session. Express only needs `middleware/auth.js` to verify the incoming Supabase JWT on each request and load the profile via Prisma, attaching `req.user = { id, role, tier }`. **Account creation is admin-only**: `POST /api/admin/users` runs server-side with the Supabase **service-role key**, calling `supabase.auth.admin.createUser({ email, password, email_confirm: true })` then inserting the matching `profiles` row — this endpoint is the only place accounts are ever created.

**Tier gating**: `requireTierFeature('nutrition')` middleware reads the caller's `profile.tier.feature_flags` and 403s with `TIER_UPGRADE_REQUIRED` if the flag is off — backed by Postgres RLS as a second layer.

**Video flow (Cloudflare Stream)**: admin requests a direct-upload URL, browser uploads straight to Cloudflare, a webhook flips `videos.status` to `ready`, admin assigns tier/client via the join tables, and clients fetch a short-lived signed playback URL through `/api/client/videos/:id/play` after an ownership/tier check.

**Key endpoints** (shared by web and mobile — the mobile plan references this list, doesn't redefine it):
- Admin: `/api/admin/{tiers,users,videos,foods,nutrition-plans,programs}` (CRUD + `videos/:id/assign`, `foods/:id/alternatives`)
- Client: `/api/client/{me,videos,videos/:id/play,nutrition/my-plan,nutrition/my-plan/items/:itemId/swap,programs/current}`

## Frontend — Next.js + Tailwind (`website/frontend/`)

App Router groups: `(marketing)` homepage (hero/services/testimonials/transformations), `(auth)/login`, `(client)` guarded layout (`dashboard`, `videos`, `videos/[id]`, `nutrition`), `(admin)` guarded layout (`clients`, `videos`, `foods`, `nutrition/[clientId]`, `tiers`). Auth via `@supabase/ssr`: `lib/supabase/client.ts` (browser) and `lib/supabase/server.ts` (Server Components), with `middleware.ts` refreshing the session cookie and redirecting unauthenticated/wrong-role users. Admin's "create client" form posts to the Express admin endpoint (service-role action) — the browser never calls Supabase Auth's admin API directly.

`tailwind.config.ts` is the single source of brand tokens: `primary #111111`, `secondary #FFFFFF`, `accent.gold #D4AF37`, `accent.red #E63946`, `font-heading: Poppins`.

## Cross-Cutting

- `.env`: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (public), `SUPABASE_SERVICE_ROLE_KEY` (server-only), `SUPABASE_JWT_SECRET`, `DATABASE_URL` (Prisma), `CLOUDFLARE_ACCOUNT_ID`/`STREAM_API_TOKEN`/signing keys, `SEED_ADMIN_EMAIL`/`SEED_ADMIN_PASSWORD`, `CORS_ORIGIN`.
- **Build order**: (1) Supabase project + Prisma schema/migrations + RLS policies + seed tiers/admin; (2) Express auth middleware + admin CRUD (video metadata stubbed); (3) real Cloudflare Stream integration; (4) client web (login → dashboard → videos → nutrition/swap); (5) admin web UI; (6) polish — marketing homepage content, Program/WorkoutLog screens, hardening.

## Verification

1. Migrate + seed tiers/admin; confirm admin login and role-gated `/api/admin/users` (403 for client tokens).
2. Admin creates a Silver and a Gold client via `POST /api/admin/users`; confirm `auth.users` + `profiles` rows with correct `tier_id`.
3. Silver client web login: Videos visible, Nutrition blocked (403 `TIER_UPGRADE_REQUIRED`); confirm RLS also blocks a direct query for other clients' rows.
4. Gold client web login: nutrition plan renders with correctly computed macros per gram.
5. Video tier-gating: upload → webhook → `ready` → assign to Gold only → Gold plays via signed URL, Silver gets 403, expired signed URL rejected on replay.
6. Food swap: tag Rice's alternatives to include Potato; swap to an unlisted food (400 rejected); swap to Potato (succeeds, `original_food_item_id` preserved, macros recalculated).
7. Extensibility check: insert a new "Platinum" `tiers` row with no code changes, assign a test client, confirm gating derives purely from data.

## Critical Files

- `website/backend/prisma/schema.prisma`
- `website/backend/src/middleware/requireTierFeature.js`
- `website/backend/src/config/supabaseAdmin.js`
- `website/backend/src/services/video.service.js`
- `website/frontend/tailwind.config.ts`
