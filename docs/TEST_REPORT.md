# Full Integration Test Pass — Test Report

Ran against the live dev Supabase project ("GYM", ref `tvbqtnaplyxpkqahpyuy`) with the backend and frontend dev servers running locally. Scope and methodology follow `CLAUDE_CODE_PROMPT_full_test_suite.md`. See `CLAUDE.md` §18 for the corresponding development-log entry.

**Suites added:**
- `backend/tests/` — Jest + Supertest, 11 files, **156 tests passed, 2 intentionally skipped** (pending real Cloudflare creds)
- `frontend/tests/e2e/` — Playwright, 6 spec files, **12/12 passed**
- `backend/scripts/seedTestUsers.js` / `teardownTestUsers.js` — dedicated `+qa`-tagged test accounts, entirely separate from the manually-seeded `test_client@comartarek.com`

---

## 1. Endpoint coverage

All backend tests sign in as real Supabase Auth users (`test.admin+qa@…`, `test.silver+qa@…`, `test.gold+qa@…`) and hit the real Express app via Supertest — no mocked auth, no mocked Prisma/Supabase.

| Endpoint | Happy | 401 | 403 (role) | Tier (403) | 400 |
|---|---|---|---|---|---|
| `GET /api/admin/dashboard/stats` | ✅ | ✅ | ✅ | — | — |
| `GET /api/admin/tiers` | ✅ | ✅ | ✅ | — | — |
| `POST /api/admin/tiers` | ✅ | ✅ | ✅ | — | ✅ |
| `PATCH /api/admin/tiers/:id` | ✅ | ✅ | ✅ | — | ✅ |
| `GET /api/admin/users` | ✅ | ✅ | ✅ | — | — |
| `POST /api/admin/users` | ✅ | ✅ | ✅ | — | ✅ |
| `GET /api/admin/users/:id` | ✅ | ✅ | ✅ | — | 404 ✅ |
| `PATCH /api/admin/users/:id` | ✅ | ✅ | ✅ | — | — |
| `DELETE /api/admin/users/:id` | ✅ (+ confirms deactivated token → 401 immediately) | ✅ | ✅ | — | — |
| `GET /api/admin/videos` | ✅ | ✅ | ✅ | — | — |
| `POST /api/admin/videos/direct-upload-url` | 502 (documented, see §3 below) | ✅ | ✅ | — | ✅ |
| `PATCH /api/admin/videos/:id` | ✅ | ✅ | ✅ | — | — |
| `PATCH /api/admin/videos/:id/assign` | ✅ | ✅ | ✅ | — | ✅ (+ 404 unknown video) |
| `DELETE /api/admin/videos/:id` | ✅ | ✅ | ✅ | — | 404 ✅ (second delete) |
| `GET /api/admin/foods` | ✅ (indirect, via list-reflects-changes checks) | ✅ | ✅ | — | — |
| `POST /api/admin/foods` | ✅ | ✅ | ✅ | — | ✅ (missing fields, negative number) |
| `PATCH /api/admin/foods/:id` | ✅ | ✅ | ✅ | — | ✅ |
| `PATCH /api/admin/foods/:id/alternatives` | ✅ | ✅ | ✅ | — | ✅ (+ 404 unknown food) |
| `DELETE /api/admin/foods/:id` (soft) | ✅ (confirms excluded from list) | ✅ | ✅ | — | — |
| `GET /api/admin/nutrition-plans` | ✅ | ✅ | ✅ | — | — |
| `POST /api/admin/nutrition-plans` | ✅ | ✅ | ✅ | — | ✅ (missing clientId/title, bad clientId, bad item) |
| `GET /api/admin/nutrition-plans/client/:clientId` | ✅ | ✅ | ✅ | — | 404 ✅ |
| `GET /api/admin/nutrition-plans/:id` | ✅ (proves route order doesn't swallow `client`) | ✅ | ✅ | — | 404 ✅ |
| `PATCH /api/admin/nutrition-plans/:id` | ✅ | ✅ | ✅ | — | — |
| `DELETE /api/admin/nutrition-plans/:id` (soft) | ✅ | ✅ | ✅ | — | — |
| `GET /api/client/me` | ✅ (gold/silver/admin) | ✅ | n/a (shared, no role gate) | n/a | — |
| `PATCH /api/client/me` | ✅ | ✅ | n/a | n/a | ✅ (empty name, bad avatarUrl type) |
| `GET /api/client/videos` | ✅ | ✅ | n/a | ✅ (dedicated no-videos tier) | — |
| `GET /api/client/videos/:id/play` | ✅ (502 documented, see §3) | ✅ | n/a | ✅ | 404 for wrong-tier* |
| `GET /api/client/nutrition/my-plan` | ✅ (macros independently recomputed) | ✅ | n/a | ✅ (silver) | 404 ✅ (no plan yet) |
| `POST /api/client/nutrition/.../swap` | ✅ (+ confirms no partial mutation on reject) | ✅ | n/a | ✅ (silver) | ✅ `INVALID_SWAP` + 404 (bad item / cross-client) |

\* **Deviation from the original prompt's assumption**: the prompt expected a Silver client requesting a Gold-only video's `/play` to get `403`. The real, correct behavior is **404 `NOT_FOUND`** — `requireTierFeature('videos')` only checks whether the caller's tier has video access at all (both Silver and Gold do), and the *per-video* tier/client assignment check inside `video.service.js` collapses "video doesn't exist" and "not assigned to you" into a single 404 so an unauthorized tier can't distinguish which videos exist. Verified this is intentional, not a bug — tests were written to match actual behavior, and the discrepancy is called out here rather than silently "corrected" by weakening the assertion.

No controller was found with zero input validation where one was clearly needed *without* a fix being applied (see §5).

---

## 2. RLS as a second layer (direct Supabase access, bypassing Express)

All in `backend/tests/rls.test.js`, using each test user's own real JWT via `supabase-js`, never Express.

| Check | Result |
|---|---|
| Client reading another client's `profiles` row | ✅ zero rows, no error (silent filter, doesn't leak existence) |
| Client reading own `profiles` row | ✅ 1 row |
| Client writing own `profiles` row directly (bypassing the backend) | ✅ blocked — **no owner-write policy exists at all**; only the backend's Prisma connection (which doesn't go through PostgREST/RLS) can write `profiles`, by design |
| Client attempting to escalate another user's `role` to `admin` | ✅ blocked |
| Client inserting a new `tiers` row directly | ✅ blocked (admin-only write policy) |
| Client reading another client's `nutrition_plans` / `nutrition_plan_items` | ✅ zero rows |
| Client reading own `nutrition_plans` | ✅ 1 row |
| Client reading a video not assigned to their tier/client | ✅ zero rows |
| Client reading a video assigned to their tier | ✅ **found and fixed a real gap — see §5** |
| Client inserting a `video_tier_assignments` row directly | ✅ blocked |
| Client uploading to their own avatar Storage path | ✅ succeeds |
| Client uploading to another user's avatar Storage path | ✅ blocked, even with a valid session |

---

## 3. Cross-feature journeys

All 6 journeys pass (`backend/tests/journeys.test.js`, 18 passed / 2 skipped).

| # | Journey | Result |
|---|---|---|
| 1 | Silver client lifecycle (create → login → correct video visibility → nutrition 403 → RLS-empty for others' plans) | ✅ pass |
| 2 | Gold client + nutrition + swap (independently-recomputed macros, swap validated against the *originally prescribed* food, invalid swap rejected with no partial mutation) | ✅ pass |
| 3 | Video assignment + playback | ✅ pass, with the Cloudflare caveat below |
| 4 | Tier extensibility (`qa_platinum` tier inserted with zero code changes; gating + RLS both derive correctly from the new row alone) | ✅ pass |
| 5 | Admin CRUD round-trip cross-cutting proofs (read-time macro recompute after editing a `FoodItem`; dashboard "Top Tier" regression) | ✅ pass |
| 6 | Phase 2 features (dashboard stats delta assertions) | ✅ pass |

**Journey 3 / Cloudflare limitation**: `CLOUDFLARE_*` credentials are still real-but-placeholder (per CLAUDE.md §7/§17). Both `POST /api/admin/videos/direct-upload-url` and `GET /api/client/videos/:id/play` correctly return a clean `502 CLOUDFLARE_STREAM_ERROR` today — this is documented, expected behavior, not a bug. Two assertions are written as `it.skip(...)` in `journeys.test.js` (a real signed manifest URL; an expired-token rejection) so they **activate automatically** once real credentials are added, rather than being silently forgotten. **The signed-URL/expiry portion of this journey remains genuinely untested** until then — do not treat the 502-path passing as equivalent coverage.

**Tier-extensibility grep**: `grep -rE "['\"](gold|silver)['\"]"` across `backend/src` found **zero** hardcoded tier-key comparisons in application logic (middleware, controllers, services). In `frontend/src` the only match is `frontend/src/app/[locale]/admin/tiers/page.tsx:106` — `<Card featured={tier.key === "gold"}>`, which decides which tier card gets a cosmetic "featured" visual highlight on the admin's own tier-management page. It doesn't gate any feature or access — real gating still comes entirely from `tier.featureFlags` everywhere else — so it's flagged here for transparency but isn't a violation of the "data, not code" rule worth changing.

---

## 4. Frontend smoke pass (Playwright)

Driven live via the `playwright-cli` skill first (screenshots/snapshots at each stage, not written blind), then codified as persisted specs under `frontend/tests/e2e/` and re-run headlessly to confirm they pass on their own — both steps done, per the task's requirement.

| Flow | Live pass | Persisted spec |
|---|---|---|
| Admin / Gold / Silver all land on shared `/home` first, role-adaptive content | ✅ | `roles-home.spec.ts` |
| Admin dashboard shows header + sidebar stacked (not overlapping) — confirmed via `getBoundingClientRect()` | ✅ | `language-rtl.spec.ts` (RTL variant) |
| Silver's `/my-plan`: Training Videos renders, Nutrition section cleanly absent (not hidden-broken) | ✅ | `roles-home.spec.ts` |
| Admin create-user form creates a real account; chained into a real login as that account | ✅ | `admin-create-user.spec.ts` |
| Gold swap (Rice → Potato → Rice) recalculates macros live, no manual refresh | ✅ | `gold-nutrition-swap.spec.ts` |
| Avatar upload updates header + profile page live via `me:updated`, no reload | ✅ | `avatar-upload.spec.ts` |
| Language toggle: `dir`/`lang`, nav mirroring, admin sidebar border/edge, `DirectionalArrow` computed `scale: -1 1` | ✅ | `language-rtl.spec.ts` |
| Language toggle round-trips from a deeply nested route without resetting to home | ✅ | `language-rtl.spec.ts` |
| WhatsApp subscribe button: correct pre-filled message, both locales, null-price fallback | ✅ | `whatsapp-subscribe.spec.ts` |

Run with `npm run test:e2e` inside `frontend/`. Zero console errors observed at any stage of the live pass.

**Real bugs found and fixed in the persisted specs themselves** (all test-authoring issues, not app bugs — see §6 for detail): the login helper matched translated field labels instead of locale-invariant placeholders (silently broke every Arabic-locale test); two assertions raced in-flight network requests instead of waiting for a real completion signal; the default 5s Playwright assertion timeout was too tight for genuine round-trips to the live hosted Supabase project and was raised to 15s.

---

## 5. Bugs found and fixed this session

1. **Missing input validation in five admin controllers** (`admin.tiers`, `admin.foods`, `admin.nutritionPlans`, `admin.videos`, `admin.users`) — malformed input (missing required fields, wrong types, negative numbers) would have hit Prisma directly and surfaced as an opaque `500`, not the app's documented `400 VALIDATION_ERROR` convention. Fixed inline, matching `client.me.controller.js`'s existing manual-validation style (no `validate.js` introduced, per the task's explicit instruction not to change that architectural convention in this pass). Also added a missing existence check to `admin.videos.assign()` (404 for an unknown video id, previously an unhandled FK error).
2. **Silver tier data drift**: the live `tiers` table had `feature_flags.nutrition = true` for Silver, contradicting both `seedTiers.js`'s defaults and the documented business model (CLAUDE.md §1: "Silver — training videos only"). Confirmed zero real Silver clients existed (only our own fresh QA account, itself created after the drift), so this was safe, contained data corruption from earlier ad-hoc admin-UI testing — not an intentional pricing/business change. Fixed by re-running `node scripts/seedTiers.js` (idempotent upsert; left `price` untouched since it isn't part of that script's payload).
3. **RLS gap**: `video_tier_assignments` had only an admin-only `for all` policy — no `select` policy for regular authenticated users at all. This meant `videos_select_assigned`'s tier-based `EXISTS` check could **never** succeed for a real client via direct Postgres/Supabase access (RLS blocked their read of the join table entirely, regardless of the outer query), even though the actual Express/Prisma-backed app worked fine (Prisma's connection doesn't go through PostgREST/RLS). This broke the defense-in-depth guarantee CLAUDE.md §5/§14 commits to, specifically for tier-assigned (not directly client-assigned) videos. **Applied live, with explicit user approval** (a schema/security change on a shared resource): a new least-privilege `video_tier_assignments_select_own` policy scoped to the caller's own tier. Documented in `prisma/rls-policies.sql`.

No security boundary was weakened to make any test pass, per the standing instruction.

---

## 6. Testing notes (friction found in the test suite itself, not the app)

- Playwright's `getByRole(..., { name: /email/i })` silently fails under the `/ar` locale since the accessible name is translated ("البريد الإلكتروني") — fixed by matching the untranslated placeholder text (`you@example.com`) instead, which is locale-invariant.
- The nutrition swap panel auto-closes only once its PATCH request actually succeeds (`openSwapFor(null)` in `my-plan/page.tsx`'s `handleSwap`) — asserting on the swapped state immediately after the click races that request. Fixed by waiting for the toggle button's label to revert to "Swap" as a real completion signal.
- The admin create-user form's tier `<select>` only gets a real value once the tiers fetch resolves a moment after mount; submitting immediately after `page.goto()` can race it and post `tierId: ""` (500→400 correctly, but a false test failure). Fixed by waiting for the select to have a non-empty value first.
- Real round-trips to the live hosted Supabase project (Auth account creation, remote JWKS fetch) routinely exceed Playwright's 5s default assertion timeout — this is genuine network latency against real infrastructure, not flakiness. Raised the global `expect.timeout` to 15s in `playwright.config.ts`.

---

## 7. Build/lint status

- `frontend`: `npm run build` ✅ clean, `npm run lint` ✅ clean (0 errors, 0 warnings).
- `backend`: no build/lint script (plain Node, per established convention) — correctness verified by the 156-test Jest/Supertest suite passing against the live project instead.

---

## 8. Cleanup

`backend/scripts/teardownTestUsers.js` run at the end of this session (also run once at the start for a clean slate). All `+qa` accounts, their nutrition plans/foods/videos/tiers, and every throwaway account created during the live Playwright pass and by the persisted specs were removed. `test_client@comartarek.com` was independently confirmed to still exist with its original seeded plan (`Style Test Plan`, White Rice 150g, no avatar) and `admin_ahmed@comartarek.com` untouched throughout.
