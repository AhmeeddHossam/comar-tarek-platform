# Phase 2 Feature Update — C. Omar Tarek Platform

Before starting, read `CLAUDE.md` and `docs/PLAN_WEBSITE.md` in full — this update builds on top of a completed, verified system (backend + DB + marketing site + admin dashboard + client dashboard, all live-tested end to end). Match existing conventions exactly rather than introducing new patterns:

- Reuse the shared UI primitives in `frontend/src/components/ui/` (`Card`, `Badge`, `Spinner`, `EmptyState`, `ErrorBanner`, `Input`, `Select`, `Button`) instead of building new one-off components.
- Reuse `Reveal` for scroll-entrance animation, the `grid-template-rows` 0fr→1fr trick for any expand/collapse UI, and the native-input-value-setter trick when testing controlled inputs.
- Brand tokens live in `frontend/src/app/globals.css`'s `@theme` block — don't hardcode colors.
- Backend controllers follow the `admin.<resource>.controller.js` / `client.<resource>.controller.js` naming pattern, gated by `requireRole` / `requireTierFeature`.
- After each feature is built, **verify it live against the real dev server and real Supabase project** the same way every prior Status Log entry did (not just a build/lint pass) — log in with real credentials, exercise the actual flow, check the network tab, confirm `npm run build` and `npm run lint` are clean.
- Add a new entry to `CLAUDE.md`'s Status Log for each feature, in the same style and level of detail as the existing entries.

## Recommended order

Do **Feature 3 (i18n routing skeleton)** first, before anything else, even though it doesn't need Arabic content yet. Reason: adding `next-intl` requires moving every route under an `app/[locale]/` segment, which touches every file that already exists. If the other four features are built first and then i18n is added afterward, all of that new work has to be moved and re-wired too. Restructure the routing now (English only, site working exactly as it does today), then build Features 1, 2, 4, 5 inside the new structure, and do the actual Arabic translation pass **last**, once all text that needs translating actually exists.

Order: **3 (routing skeleton only) → 5 → 4 → 1 → 2 → 3 (Arabic content + RTL pass, covering everything built above)**.

---

## Feature 3a: i18n routing skeleton (do first)

**Goal:** Restructure the app to support locale-prefixed routes without changing any behavior yet.

- Add `next-intl`. Move every existing route into `app/[locale]/...` (marketing group, `(auth)/login`, `(client)` routes, `admin/*`). Keep the current URL structure otherwise identical, just prefixed with `/en/...` (and later `/ar/...`).
- `middleware.ts`/`proxy.ts`: combine `next-intl`'s locale-detection middleware with the existing auth/role redirect logic in `proxy.ts` — locale detection must not break the existing unauthenticated → `/login`, wrong-role → other dashboard's home redirects. Default locale `en`, `localePrefix: 'always'` or `'as-needed'` — pick `'as-needed'` so English URLs stay clean (no `/en/` prefix) and only Arabic gets `/ar/` prefixed, unless you'd rather have both explicit; note the tradeoff in the Status Log entry.
- Create `messages/en.json` with **empty/placeholder structure only** for now (keys for nav, hero, tiers, testimonials, about, footer, auth, dashboard-common) — don't translate yet, just wire the plumbing so `useTranslations()` calls work and return the existing English copy.
- Verify: every existing page still renders identically, every existing test flow (login, tier-gating redirects, nutrition swap, video assign) still passes exactly as before. This step should be invisible to a user — only the URL structure changes.

## Feature 5: Navbar everywhere + admin sidebar

**Goal:** Consistent header across every page; admin nav becomes a left sidebar instead of the current top pill-bar.

- Marketing `Header` should render on every route that doesn't already have its own nav — confirm it's present on `(auth)/login` (it already is, per the existing `(auth)/layout.tsx`) and stays present through Feature 3's route restructuring.
- **Admin**: replace the current top pill-nav with a fixed left sidebar — logo/brand mark at top, nav links stacked vertically (Users, Tiers, Videos, Foods, Nutrition Plans, and the new Dashboard link from Feature 1) with the same active-state highlight logic already in place, logout pinned at the bottom. Keep dark theme + gold accent. Main content area shifts right to accommodate the sidebar width; make it collapsible on smaller screens (icon-only or an off-canvas drawer) — reuse the mobile-menu open/close animation pattern already built for the marketing header.
- **Client dashboard** keeps its existing top nav (no sidebar requested for it) — no change here beyond what Feature 4 adds.
- Verify live: every route has a visible, working nav; admin sidebar active-link tracking works across all admin pages; mobile collapse works; nothing regresses the marketing header's existing sweep-underline/active-link behavior.

## Feature 4: Client profile page + avatar

**Goal:** A page where the client can view their plan summary, and change their username and avatar image; the header shows their avatar instead of a Login button once signed in.

- **Data model**: Prisma migration adding `avatar_url` (nullable string) to `profiles`.
- **Storage**: new Supabase Storage bucket `avatars` — public read, RLS policy restricting write/update/delete to the authenticated user's own path (e.g. `avatars/{user_id}/*`). Document the policy in `prisma/rls-policies.sql` alongside the existing table RLS policies for consistency, even though bucket policies are configured separately.
- **Backend**: `PATCH /api/client/me` accepting `{ name?, avatar_url? }`, validated, updates the caller's own `profiles` row only (never trust a client-supplied id — use `req.user.id`).
- **Frontend**: new page `(client)/profile/page.tsx`. Shows: current tier badge, a summary of their active plan (link to `/my-plan` for full detail, or inline summary — your call, keep it simple), an editable name field, and an avatar uploader (click/drag, client-side preview, upload to the `avatars` bucket via the authenticated Supabase browser client, then `PATCH /api/client/me` with the resulting public URL). Fall back to initials-in-a-circle when no avatar is set.
- **Header change**: once signed in, replace the "Login" nav item with the avatar (or initials fallback) + a small chevron, opening a dropdown with Profile / My Plan / Logout. Apply this in both the marketing/client header and the new admin sidebar (admin also has a `profiles` row and can set their own name/avatar the same way).
- Verify live: upload a real image as the test client, confirm it persists across reload, confirm the header updates everywhere, confirm a client **cannot** overwrite another client's avatar path (test this the same way the swap-validation bypass was tested previously — attempt a direct write to a different user's path and confirm RLS rejects it).

## Feature 1: Admin analytics dashboard

**Goal:** A real dashboard landing page for admin — client counts, revenue, tier breakdown — instead of landing directly on the Users table.

- **Backend**: `GET /api/admin/dashboard/stats` (admin-only). Returns, per tier: client count (active only, and total incl. inactive), and `revenue = activeClientCount * tier.price` (treat `null` price as `0` and flag it in the response so the UI can show "set a price" instead of a silent 0 — several tiers may still have `price: null` per the current seed). Also return overall totals (`totalClients`, `totalActiveClients`, `totalRevenue`).
- **Frontend**: new page `admin/page.tsx` (or `admin/dashboard/page.tsx` if `admin/page.tsx` conflicts with existing routing — check), becomes the new post-login landing page for admin (update `proxy.ts`'s post-login redirect from `/admin/users` to this new route). Layout: summary cards at the top (total clients, total active, total revenue) using the existing `Card` primitive, then a per-tier breakdown (count + revenue) — use simple Tailwind bar/progress visualizations rather than pulling in a charting library, to keep the bundle light and match the existing hand-rolled animation style (Reveal, glow-sweep, etc.) rather than a generic chart-library look. Highlight whichever tier currently has the highest revenue as the "top tier," but show both count and revenue for every tier so the admin isn't limited to one definition of "best."
- Verify live: seed or use existing test data across both tiers, confirm the numbers match what's actually in the DB (cross-check manually like prior sessions did with the macro math), confirm a tier with `price: null` shows the "set a price" flag instead of `$0`, confirm client-role tokens get 403 on the stats endpoint.

## Feature 2: WhatsApp subscribe flow

**Goal:** Tier cards on the marketing site get a "Subscribe" button that opens WhatsApp with a pre-filled message, instead of (or alongside) "Contact Us."

- Purely frontend, no backend change. Add `NEXT_PUBLIC_WHATSAPP_NUMBER` to `frontend/.env.local` / `.env.example` (international format, digits only, e.g. `2010XXXXXXXX`).
- Button builds a `https://wa.me/<NUMBER>?text=<encoded>` link, opened in a new tab. Message template, adjust wording as you like:
  > "Hi! I'd like to subscribe to the {tierName} tier ({price} EGP/month). Please confirm payment details — I understand I'll receive my login email and password once payment is confirmed."
- If `tier.price` is `null`, fall back to the existing "Contact for pricing" copy instead of putting a blank/`null` into the WhatsApp message.
- Verify live: click through as an anonymous visitor, confirm the link opens WhatsApp Web/app with the correct pre-filled text and correct number, confirm the `null`-price fallback path.

## Feature 3b: Arabic content + RTL (do last)

**Goal:** Full Arabic translation and correct RTL layout, now that every other feature above already exists in English.

- Fill in `messages/ar.json` with real Arabic translations for every key used across marketing, auth, client, and admin surfaces (including everything added in Features 1, 2, 4, 5 above).
- Set `dir="rtl"` on `<html>` when locale is `ar` (via the root layout, based on the `[locale]` param).
- **RTL audit**: this codebase already has plenty of directional Tailwind classes from earlier sessions (`pl-`, `pr-`, `ml-`, `mr-`, left/right-anchored positioning in the admin sidebar, dropdowns, mobile menu, etc.). Go through every component and swap directional utilities for logical ones (`ps-`/`pe-`, `ms-`/`me-`, `start-`/`end-`) so the mirror is automatic rather than needing a duplicate RTL stylesheet. Pay particular attention to: the admin sidebar (should flip to the right in RTL), the header avatar dropdown, icons that imply direction (chevrons, arrows), and the language toggle itself.
- Font: Poppins doesn't render Arabic well — add an Arabic-appropriate pairing (e.g. Cairo or Tajawal via `next/font/google`) applied when locale is `ar`, keep Poppins for `en`.
- Language toggle: an animated pill/bullet switch in the header (English ↔ Arabic) using `next-intl`'s locale-aware `Link`/`useRouter` so it swaps locale while staying on the same page. Place it in the marketing header, the client nav, and the admin sidebar.
- Verify live in **both languages**, not just visually — switch language on every major page (home, tiers, login, my-plan, profile, admin dashboard, admin sidebar) and confirm: text is correct, layout has genuinely mirrored (not just text-align: right on an otherwise LTR layout — check with computed styles the way prior sessions checked `text-align`/`transform`), the language toggle round-trips correctly, and nothing in the existing tier-gating/auth flow broke.

---

## Definition of done

- [ ] i18n routing skeleton in place, all existing functionality unchanged (Feature 3a)
- [ ] Admin sidebar live on all admin pages, marketing/client header present everywhere (Feature 5)
- [ ] Client profile page + avatar upload working, header reflects logged-in state (Feature 4)
- [ ] Admin dashboard shows real client/revenue/tier numbers, is the new post-login landing page (Feature 1)
- [ ] WhatsApp subscribe buttons live on tier cards, correct message + fallback for null price (Feature 2)
- [ ] Full Arabic translation + verified RTL layout across every page, including everything built above (Feature 3b)
- [ ] `CLAUDE.md` Status Log updated with one entry per feature, matching existing detail/verification style
- [ ] `npm run build` and `npm run lint` clean in both `frontend/` and `backend/`
