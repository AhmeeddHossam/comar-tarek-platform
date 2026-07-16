# Test Report — C. Omar Tarek Platform

This is the automated test suite's report, covering the full backend API, RLS policies, cross-feature journeys, and a frontend Playwright smoke pass. See `CLAUDE.md` §18 for the narrative development log (what changed and why); this file is the coverage/results snapshot. Update both together whenever the suite changes materially.

**How to run:**

```
cd backend && npm run test:setup && npm test; npm run test:teardown   # or npm run test:all
cd frontend && npm run test:e2e   # requires both dev servers already running (see CLAUDE.md §8)
```

---

## 1. Backend endpoint coverage

221 tests across 14 files (219 passing, 2 intentionally `it.skip`'d pending real Cloudflare Stream credentials — see §3, Journey 3). Every endpoint below is covered for: happy path, 401 (no token), 403 (wrong role or wrong tier, `TIER_UPGRADE_REQUIRED` where tier-gated), and 400 (malformed input) where applicable.

### Admin (`requireRole('admin')`)

| Endpoint | File |
|---|---|
| `GET /dashboard/stats` | `admin.dashboard.test.js` |
| `GET/POST /tiers`, `PATCH /tiers/:id` | `admin.tiers.test.js` |
| `GET/POST /users`, `GET/PATCH/DELETE /users/:id` | `admin.users.test.js` |
| `GET /users/:id/progress` | `client.progress.test.js` (covered alongside the client-side progress endpoints) |
| `GET/POST /videos`, `POST /videos/direct-upload-url`, `PATCH /videos/:id`, `PATCH /videos/:id/assign`, `DELETE /videos/:id` | `admin.videos.test.js` |
| `GET/POST /foods`, `PATCH /foods/:id`, `DELETE /foods/:id`, `PATCH /foods/:id/alternatives` | `admin.foods.test.js` |
| `GET/POST /nutrition-plans`, `GET /nutrition-plans/client/:clientId`, `GET/PATCH/DELETE /nutrition-plans/:id` | `admin.nutritionPlans.test.js` |
| `GET/POST /programs`, `GET /programs/client/:clientId`, `GET/PATCH/DELETE /programs/:id` | `admin.programs.test.js` **(new this pass)** |

### Client (`auth`, some also `requireTierFeature`)

| Endpoint | File |
|---|---|
| `GET/PATCH /me` | `client.me.test.js` |
| `GET /progress`, `POST /progress`, `DELETE /progress/:id` (not tier-gated) | `client.progress.test.js` **(new this pass)** |
| `GET /videos`, `GET /videos/:id/play` | `client.videos.test.js` |
| `GET /nutrition/my-plan`, `POST /nutrition/my-plan/items/:itemId/swap` | `client.nutrition.test.js` |
| `GET /workout/my-program`, `POST /workout/my-program/log` | `client.workout.test.js` **(new this pass)** |

All routes double-checked against the live `admin.routes.js`/`client.routes.js` registration order (the `/:id` vs `/client/:clientId` and `/:id` vs `/:id/assign` ordering gotchas documented in CLAUDE.md §18 are exercised directly, not assumed).

---

## 2. RLS — direct-Supabase checks, bypassing Express (`rls.test.js`, 29 tests)

Every restricted table is queried directly with each test user's real JWT (never mocked), proving Postgres enforces the same rules independently of the Express layer:

- `profiles` — cross-client read returns zero rows (not an error); no owner-write policy (writes only via the backend/Prisma path); role-escalation write attempt rejected.
- `tiers` — client insert attempt rejected (admin-only write policy).
- `nutrition_plans` / `nutrition_plan_items` — cross-client read returns zero rows; own-row read works.
- `videos` / `video_tier_assignments` — unassigned client gets zero rows; assigned tier can read; client insert into the assignment join table rejected.
- `programs` / `program_exercises` / `workout_logs` **(new this pass)** — cross-client read returns zero rows on all three; own-row read works; a client can insert their own `workout_logs` row (insert-own policy) but not one spoofing another client's `client_id`; insert-only confirmed (no update/delete policy exists for this table by design).
- `progress_logs` **(new this pass)** — cross-client read returns zero rows; a client can insert/read/delete their own row; cannot insert with a spoofed `client_id`; cannot delete another client's row.
- `progress-photos` Storage (private bucket) **(new this pass)** — owner can upload to their own path; cannot upload to another user's path; a raw public URL 400s even for the owner (bucket is genuinely private, not just conventionally treated as such); the owner's signed URL resolves (200), but a different client's *request* for a signed URL to the same path itself fails — RLS blocks even generating a signed URL for a non-owner, not just the final fetch.
- Avatar Storage (public bucket) — owner can upload to their own path; cannot upload to another user's path even with a valid session (regression-proven, not just asserted once).

---

## 3. Cross-feature journeys (`journeys.test.js`, 18 tests, 2 skipped)

| # | Journey | Result |
|---|---|---|
| 1 | Silver client lifecycle (create → videos tier-visible only → nutrition 403 `TIER_UPGRADE_REQUIRED` → RLS-confirmed) | ✅ |
| 2 | Gold client + nutrition + swap (macros recomputed independently in the test and asserted equal; swap validated against the *originally prescribed* food's alternatives; invalid swap rejected with no partial mutation) | ✅ |
| 3 | Video assignment + playback | ✅ for the documented-current-behavior path (clean `502 CLOUDFLARE_STREAM_ERROR` on upload-slot and playback, since `CLOUDFLARE_*` creds are still placeholders per CLAUDE.md §7/§17); **2 assertions intentionally `it.skip`'d** (genuine signed-manifest-URL, expired-URL rejection) — these activate automatically once real Cloudflare creds land. This portion remains genuinely untested until then; not glossed over. |
| 4 | Tier extensibility — a brand-new `qa_platinum` tier row inserted directly (zero code changes) correctly gates a client through both `requireTierFeature` and RLS. Grep for hardcoded `'gold'`/`'silver'` in `backend/src`: zero matches. | ✅ |
| 5 | Admin CRUD round-trip across tiers/users/videos/foods/nutrition-plans, plus the dashboard "Top Tier" regression test (only set once a tier's revenue is genuinely `> 0`; `priceIsSet` correctly distinguishes "$0 unpriced" from a real zero) | ✅ |
| 6 | Phase 2 features — dashboard stats match a known seeded set exactly; avatar Storage RLS; at least one full round-trip under both `en` and `/ar` | ✅ |

---

## 4. Frontend — Playwright (`frontend/tests/e2e/`, 10 spec files, 24 tests)

Driven against the real dev server (`localhost:3000`) + live backend (`localhost:4000`) + live Supabase project, never mocked. Uses a mix of the persistent documented fixtures (`admin_ahmed@comartarek.com`, `test_client@comartarek.com`) for read-mostly/revert-in-place flows, and throwaway `qa.e2e.*`-tagged accounts (created via the real admin API, deactivated in a `finally` block) for flows that mutate state more invasively (workout programs, progress logs).

| Spec | Covers |
|---|---|
| `roles-home.spec.ts` | Role-adaptive `/home` for admin/Gold/Silver; Silver's `/my-plan` cleanly omits Nutrition |
| `admin-create-user.spec.ts` | Create-user form produces a real, working account (chains into an actual login) |
| `gold-nutrition-swap.spec.ts` | Real swap + live macro recalculation, reverted in place |
| `avatar-upload.spec.ts` | Avatar propagates live to header/sidebar/profile via `me:updated`, no reload |
| `language-rtl.spec.ts` | `dir`/`lang` toggle, admin sidebar mirrored border, `DirectionalArrow` computed `scale`, nested-route round-trip |
| `whatsapp-subscribe.spec.ts` | Pre-filled WhatsApp message correct in both locales |
| `workout-program.spec.ts` **(new this pass)** | Admin builds a program via `/admin/programs/new` → Gold client sees it on `/my-plan` and logs a session → Silver client sees no Workout section at all |
| `progress-tracking.spec.ts` **(new this pass)** | Silver can log (proves not tier-gated); Gold logs 2 weigh-ins → Weight Trend chart renders → both deleted, ending at the empty state; measurements-only entry via the expand panel |
| `marketing-sections.spec.ts` **(new this pass)** | HowItWorks → Testimonials → Tiers → TierComparison → FAQ render in the correct order; comparison table's Gold-only row matches real gating; FAQ items expand independently; `/ar` shows real translated copy |

**Environment characteristic, not a bug**: running the entire 20+-test suite back-to-back in rapid succession can trip Supabase Auth's request rate limit (observed as a raw non-JSON `"Too many requests"` response instead of the expected JSON), since nearly every spec performs a real `signInWithPassword` and/or `admin.createUser` call against the live hosted project. When this happens, the affected tests fail with a `SyntaxError: Unexpected token 'T'...` while parsing the response. This is infrastructure-level throttling, not an application or test defect — confirmed by re-running the exact same failing tests in isolation a few minutes later, where they passed cleanly. If the full suite is run repeatedly in a short window (e.g., iterating on a fix), expect to occasionally wait out a cooldown.

---

## 5. Real bugs found and fixed this pass

1. **`frontend/.../(client)/progress/page.tsx` — silent no-op on submit if `useMe()` hadn't resolved yet.** `handleSubmit` had `if (!me) return;` with no user-facing feedback and the "Save Log" button left enabled the whole time — a real user on a slow connection could type a value and click Save before the profile fetch resolved, and the click would do nothing at all (no error, no saved row). Fixed by disabling the button until `me` is loaded (`disabled={submitting || !me}`), which also makes Playwright's actionability wait naturally block the click until the race is closed. Found via the new `progress-tracking.spec.ts`, not by inspection.
2. **Tailwind v4 `w-full` vs. `w-N` cascade conflict**, found in three locations (one newly-written, two already-shipped): the shared `Input`/`Select` components hardcode `w-full` earlier in the generated stylesheet than any consumer-supplied numeric width class, so plain `className="w-20"`-style overrides silently lose. Fixed using Tailwind v4's trailing `!` modifier (`w-20!`, `w-28!`, `w-24!`) at each site: the new workout-program builder's Sets/Reps/Target-kg inputs, the already-shipped nutrition-plan builder's Grams input, and the already-shipped admin Tiers page's price input. Verified via `getComputedStyle` before/after at each site.
3. **Workout log form fields had no visible labels** — pre-filled values (e.g. "3", "8-10", "40") gave no indication which field was which, since `placeholder` text never renders once a field has a value. Fixed with always-visible `<label>`s above each input in `my-plan/page.tsx`'s `WorkoutSection`.

See CLAUDE.md §18 for the three bugs found and fixed in the *original* full-integration-test pass that preceded this one (missing input validation across five admin controllers; an RLS defense-in-depth gap on `video_tier_assignments`; a data-drift issue on Silver's `nutrition` feature flag), plus the smaller bugs fixed while building the workout/progress features themselves (a null-narrowing JSX bug, a TypeScript tuple-narrowing bug) — not repeated here to avoid duplication.

---

## 6. Known limitations

- **Cloudflare Stream**: `CLOUDFLARE_*` env vars are still placeholders (CLAUDE.md §7/§17) — upload-slot and playback endpoints correctly 502 with `CLOUDFLARE_STREAM_ERROR` today; this is asserted as current expected behavior. The 2 skipped assertions in Journey 3 (real signed URL, expired-URL rejection) remain genuinely untested until real credentials exist.
- **Supabase Auth rate limiting** on rapid full-suite Playwright runs (see §4) — not a defect, just a real constraint of testing against a live hosted project rather than a local/mocked one.
- **Deactivated QA accounts accumulate over repeated runs** — `DELETE /api/admin/users/:id` (used by every Playwright spec's cleanup) sets `profiles.isActive = false`; it does not delete the Supabase Auth user or the profile row. This is the established, pre-existing convention across the whole Playwright suite (not introduced by this pass) — flagging it here since it means the project's `auth.users`/`profiles` tables will slowly accumulate inert `qa.e2e.*`/`qa.j*` rows over time. Not fixed as part of this pass (would mean changing an established cleanup convention across the whole existing suite, out of this task's scope).

---

## 7. Verified clean project state

`backend/scripts/teardownTestUsers.js` run after the full backend suite — the three dedicated `+qa` Jest accounts and everything created under them are removed. `test_client@comartarek.com` (Gold) and `admin_ahmed@comartarek.com` independently confirmed unchanged. `frontend`: `npm run build` and `npm run lint` clean. `backend` has no build/lint script (plain Node) — correctness verified by the 219-test suite passing against the live project instead.
