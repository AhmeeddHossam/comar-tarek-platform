# Full Integration Test Pass — C. Omar Tarek Platform

Read `CLAUDE.md` and `docs/PLAN_WEBSITE.md` first for the current architecture, endpoint list, and data model. `CLAUDE.md` is the more current source of truth for anything that's drifted since `PLAN_WEBSITE.md` was written (Phase 2 — dashboard stats, WhatsApp flow, avatar/profile, i18n/RTL, admin sidebar — has already shipped; see §15/§18 there). The goal of this session is not new features — it's proving every API, controller, and cross-cutting rule (auth, role, tier-gating, RLS) actually works correctly **together**, end to end, against the real dev Supabase project, and leaving behind an automated test suite that can be re-run after every future change instead of re-verified by hand each time.

## Setup

- Add `backend/scripts/seedTestUsers.js` (idempotent, same pattern as `seedAdmin.js`): creates three dedicated test accounts via `supabase.auth.admin.createUser` — a test admin, a test Silver client, a test Gold client — using clearly-tagged emails (e.g. `test.admin+qa@...`, `test.silver+qa@...`, `test.gold+qa@...`) and passwords from new env vars (`TEST_ADMIN_EMAIL`/`PASSWORD`, etc., `.env.example` updated). Never reuse real client accounts for testing.
  - **Note**: `test_client@comartarek.com` already exists in the live project as a real seeded Gold-tier account (created by `seedTestClient.js`, used for manual/Playwright verification in past sessions — see §8/§18). Keep the new `+qa`-tagged accounts and their data entirely separate from it; don't let teardown touch `test_client@comartarek.com` or its existing plan/food data.
- Add `backend/scripts/teardownTestUsers.js` — deletes the three `+qa` test accounts and any nutrition/video/food data created under them, so the suite can run repeatedly against the real project without accumulating garbage. Run this both before and after the suite.
- Add Jest + Supertest to `backend/` (`backend/tests/`), mirroring the existing `controllers/` folder structure (`tests/admin.users.test.js`, `tests/client.nutrition.test.js`, etc.). Tests get real JWTs by signing in as the seeded test users through Supabase Auth (not by mocking auth) — this is what actually proves `middleware/auth.js` and RLS work, not just business logic in isolation.

## 1. Endpoint coverage — every route, every failure mode

Current routes (per `CLAUDE.md` §11 — check this against `PLAN_WEBSITE.md` and reconcile if anything has drifted further since this prompt was written):

**Admin** (`requireRole('admin')`): `/api/admin/dashboard/stats`, `/api/admin/tiers`, `/api/admin/users`, `/api/admin/videos` (+ `:id/assign`), `/api/admin/foods` (+ `:id/alternatives`), `/api/admin/nutrition-plans` (GET list, GET `/client/:clientId`, GET `/:id`, POST/PATCH/DELETE — note the route-order gotcha already documented in §18: `/:id` is registered *after* `/client/:clientId` so Express doesn't swallow `client` as an id).

**Client** (`auth`, some also `requireTierFeature`): `/api/client/me` (GET, PATCH `{ name?, avatarUrl? }`), `/api/client/videos`, `/api/client/videos/:id/play`, `/api/client/nutrition/my-plan`, `/api/client/nutrition/my-plan/items/:itemId/swap`.

For **every** endpoint above, write tests covering:

- **Happy path** — correct role, correct data, expected status + shape.
- **No token** — 401.
- **Wrong role** — client token on an admin route, and vice versa where applicable — 403.
- **Wrong tier** (client routes gated by `requireTierFeature`) — Silver token on `/api/client/nutrition/my-plan` → 403 with `TIER_UPGRADE_REQUIRED`, not a generic error.
- **Malformed/invalid input** — missing required fields, invalid IDs, out-of-range values — confirm each controller rejects with 400, not a 500.
  - **Correction**: this codebase does **not** use the scaffolded `validate.js` zod middleware — per §18/§12, it was deliberately left unwired (manual inline validation is the established convention, e.g. `client.me.controller.js`'s `update()`). So test the actual inline validation in each controller, not a shared `validate.js` layer. If you find a controller with no input validation at all where one is clearly needed, that's a real bug — fix it using the same inline-validation convention as the rest of the codebase, don't introduce `validate.js` for the first time as part of this pass (that would be a bigger architectural change than this session's scope).

Build this into a checklist table in the final report (endpoint × happy/401/403/tier/400) so gaps are visible at a glance, not just "tests pass."

## 2. RLS as a second layer, not just Express

For each of the three test users, run a handful of **direct Supabase queries** (using their JWT, bypassing Express entirely) against tables that should be restricted, e.g.:

- Silver/Gold client querying another client's `nutrition_plans` or `profiles` row directly — must return zero rows, not an error that leaks existence.
- Client attempting to query `videos` they aren't assigned (by tier or by direct assignment) — zero rows.
- Client attempting a direct `UPDATE`/`INSERT` on any table only admins should write to — rejected by RLS even though no Express route would allow it either.
- **Avatar Storage RLS** — a client attempting to write to another user's `avatars/{other_user_id}/...` path must get rejected. This exact check was already done manually once for Feature 4 (§18) using an in-browser JWT read from the session cookie via `page.evaluate`, never printed to the transcript; reuse that same pattern (or the Supertest/direct-Supabase-client equivalent) rather than inventing a new approach.

This is the actual point of the defense-in-depth design from `PLAN_WEBSITE.md`/§5 — a bug in Express middleware should still be caught by Postgres. Prove that, don't just assume it.

## 3. Cross-feature journeys (the "work well together" part)

Script these as full multi-step integration tests, each one exercising several controllers/tables in sequence:

1. **Silver client lifecycle**: admin creates Silver client (`POST /api/admin/users`) → client logs in → videos list shows correctly assigned/tier-visible videos only → nutrition endpoints return 403 with `TIER_UPGRADE_REQUIRED` → direct RLS query for nutrition also empty (ties into #2).
2. **Gold client + nutrition + swap**: admin creates Gold client → admin builds a nutrition plan with meals/items → client fetches `/nutrition/my-plan` → confirm macros are computed correctly at read time (`food_item.macros * (grams / serving_size_grams)` — recompute independently in the test and assert equality, don't just check the response isn't empty) → client swaps an item to a listed alternative (succeeds, `original_food_item_id` preserved, and the swap is validated against the *originally prescribed* food's alternatives per the real bug fixed in §18, not the currently-selected food's alternatives) → client attempts swap to a food **not** in `food_alternatives` (400 rejected) → confirm the rejected swap didn't partially mutate anything.
3. **Video assignment + playback** — **note the Cloudflare constraint**: per §7/§17, `CLOUDFLARE_*` credentials are still real-but-placeholder in this project, so the direct-upload and signed-playback-URL calls currently 502 cleanly with a `CLOUDFLARE_STREAM_ERROR` code rather than succeeding (this is documented, expected behavior, not a bug to fix). Structure this journey as:
   - Admin requests upload URL → assert the clean `502`/`CLOUDFLARE_STREAM_ERROR` today (matching current documented behavior) rather than asserting a real signed URL.
   - Insert video metadata directly via the same pattern `seedTestVideos.js` already uses (Prisma insert for metadata, real `PATCH /api/admin/videos/:id/assign` for the assignment itself — the part that actually matters for tier/client-gating) so playback-gating can still be tested without real Cloudflare creds.
   - Assign to Gold tier only → Gold client requests `/videos/:id/play` → Silver client requests same → 403.
   - Write the signed-URL/expired-URL assertions as tests that are skipped or clearly marked pending until real Cloudflare creds land (see §17), so they activate automatically later instead of being silently forgotten. Don't mark this journey "passing" on the strength of the 502 path alone — call out in the report that the signed-URL portion is untestable until real creds exist.
4. **Tier extensibility**: insert a brand-new tier row directly (e.g. "Platinum" with a feature flag on) with zero code changes → create a test client on it → confirm every gate (`requireTierFeature`, RLS) derives correctly from the new row alone, proving nothing is hardcoded to `silver`/`gold` anywhere in the codebase (grep for hardcoded tier-key strings as an extra check, not just a passing test).
5. **Admin CRUD round-trip**: for each admin resource (tiers, users, videos, foods, nutrition-plans) — create → read → update → delete (or deactivate via `profiles.is_active`, where hard-delete isn't appropriate) → confirm the change is visible through the corresponding client-facing read where relevant.
   - **Dashboard stats regression test**: explicitly cover the "Top Tier" bug already found and fixed in §18 — `topTierId` must only be set once at least one tier's revenue is genuinely `> 0`; with every tier's revenue at 0 (e.g. a tier with clients but no price set, vs. a priced tier with zero clients), `topTierId` must be `null`/absent, not arbitrarily crowning whichever tier the reduce happened to hit first. Also assert the `priceIsSet` flag correctly distinguishes "$0 because unpriced" from a real zero.
6. **Phase 2 features** (already shipped — see §15 — not conditional on "if landed"):
   - Dashboard stats endpoint: seed a known set of test clients across tiers, assert the returned per-tier `clientCount`/`activeClientCount`/`revenue` and overall totals match exactly what was seeded.
   - Avatar upload: confirm a client can write to their own storage path and gets rejected (via storage RLS) writing to another user's path (ties into #2's avatar RLS check — don't duplicate, just confirm coverage exists).
   - Locale switching: confirm at least one full request/response round-trip works correctly under both unprefixed (`en`, default) and `/ar`-prefixed routes — remember `localePrefix: 'as-needed'` means English stays unprefixed and only Arabic gets `/ar/...`.

## 4. Frontend smoke pass — drive it live with the Playwright skill

Not full coverage, just enough to prove the UI and API are actually wired together correctly, since the tests above only prove the API in isolation. Use the **Playwright MCP skill** to actually drive a real browser against the running dev server (`npm run dev` in `frontend/`) rather than writing test code blindly and hoping it matches the real DOM — click through it live, take screenshots at each step, and only write it up as passing once you've watched it happen.

Keep the actual current post-login/redirect shape in mind (§5/§14) rather than the older assumption of separate dashboards:

- Login as each of the three test roles → both roles land on the **shared `/home` landing page** first (role-adaptive content, tier badge for clients), not straight into a role-specific dashboard → from there, navigate into the correct next step (My Plan / Dashboard) → screenshot each stage.
- Silver client: `/my-plan` is a combined hub — videos section renders, but the nutrition section is **absent entirely** (it only renders when `me.tier.featureFlags.nutrition` is set), not a hidden nav item — confirm it's cleanly absent, not silently broken or throwing.
- Gold client: nutrition plan renders inside `/my-plan`, swap UI works end to end against the real API — click the actual swap button, confirm the UI reflects the new food item without a manual refresh.
- Admin: create-user form (`/admin/users`) actually creates a working account — chain into a real login as that new user in the same session to prove the full loop, not just that the form submitted.
- Language toggle: click through it and confirm the layout actually mirrors under `dir="rtl"` (admin sidebar border/edge, nav link ordering, arrow glyph mirroring via `DirectionalArrow`) — not just that the page didn't crash. Confirm the toggle round-trips correctly from a deeply nested route without resetting to home (already verified once per §18 — this is regression coverage, not new discovery).
- Avatar upload: open it, confirm the header/sidebar/profile-page avatars all update live via the `me:updated` event without a page reload (established pattern from §18's Feature 4 verification).
- WhatsApp subscribe button: click it and confirm the pre-filled message is correct in both locales, including the null-price "(Contact for pricing)" fallback.

Once each flow is confirmed working live through the Playwright skill, codify it as a persisted `@playwright/test` spec under `frontend/tests/e2e/` (one file per journey above) so it can be re-run headlessly via `npx playwright test` in the future without needing the interactive skill again. The live pass is how you *find* real bugs against the real DOM; the saved spec is what makes the coverage repeatable.

## 5. Report + fixes

- Any bug found gets fixed as part of this session, not just logged — this is a verification pass with teeth, not a report for its own sake. Never weaken a security boundary (tier gating, RLS, admin-only account creation) to make a test pass — see §14/§20 rule 5.
- Produce `TEST_REPORT.md` at the repo root: the endpoint coverage table from #1, results of the RLS checks from #2, pass/fail on each journey from #3, and a short list of anything fixed along the way. Explicitly note the Cloudflare-placeholder-creds limitation on the video journey rather than glossing over it.
- Add a corresponding `CLAUDE.md` §18 Status Log entry in the existing style (see rule 2 in §20 — what changed, real bugs found and how fixed, how it was verified).
- Confirm `npm run build` and `npm run lint` are clean in `frontend/` after any fixes. **Backend has no build/lint script** (plain Node, per §18's Feature 1 entry) — verify backend correctness instead by running the new Jest/Supertest suite and exercising the live endpoints directly, matching the established convention rather than expecting a lint pass that doesn't exist.
- Run `teardownTestUsers.js` at the end so no test data is left in the real project. Double-check the pre-existing `test_client@comartarek.com` account and its data are untouched.

## Definition of done

- [ ] Automated backend test suite exists under `backend/tests/`, covers every endpoint's happy/401/403/tier/400 cases (validated against actual inline-validation behavior, not a nonexistent `validate.js` layer)
- [ ] RLS verified independently of Express for every restricted table, including avatar Storage RLS
- [ ] All 6 cross-feature journeys pass (including Phase 2 coverage as standard, not conditional), including the tier-extensibility check with zero hardcoded tier names found, and the Top Tier dashboard-stats regression test
- [ ] Video/playback journey clearly documents the Cloudflare-placeholder-creds limitation and structures the signed-URL assertions to activate once real creds land
- [ ] Frontend smoke pass covers all three roles and both locales, verified live via the Playwright skill (not just written blind), with persisted specs saved under `frontend/tests/e2e/`
- [ ] `TEST_REPORT.md` and `CLAUDE.md` Status Log updated
- [ ] Test users/data cleaned up, real project (including the pre-existing `test_client@comartarek.com` account) left as it was before the run
