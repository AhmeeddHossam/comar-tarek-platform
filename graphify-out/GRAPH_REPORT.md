# Graph Report - .  (2026-07-10)

## Corpus Check
- Corpus is ~22,032 words - fits in a single context window. You may not need a graph.

## Summary
- 566 nodes · 738 edges · 86 communities (53 shown, 33 thin omitted)
- Extraction: 90% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 69 edges (avg confidence: 0.87)
- Token cost: 496,829 input · 0 output

## Community Hubs (Navigation)
- [[_COMMUNITY_Cross-Cutting Rationale & Shared Frontend Primitives|Cross-Cutting Rationale & Shared Frontend Primitives]]
- [[_COMMUNITY_Backend package.json Dependencies|Backend package.json Dependencies]]
- [[_COMMUNITY_Frontend package.json Dependencies|Frontend package.json Dependencies]]
- [[_COMMUNITY_Backend Config Layer (envSupabaseAdminStreamProviderseedAdmin)|Backend Config Layer (env/SupabaseAdmin/StreamProvider/seedAdmin)]]
- [[_COMMUNITY_Backend Routes & AuthTier Middleware Pipeline|Backend Routes & Auth/Tier Middleware Pipeline]]
- [[_COMMUNITY_Express App Bootstrap (app.jsserver.jsroutes index)|Express App Bootstrap (app.js/server.js/routes index)]]
- [[_COMMUNITY_Frontend tsconfig Compiler Options|Frontend tsconfig Compiler Options]]
- [[_COMMUNITY_Dashboard Pages + apiFetch (AdminClient)|Dashboard Pages + apiFetch (Admin/Client)]]
- [[_COMMUNITY_Admin UsersVideos Pages + InputSelectEmptyState|Admin Users/Videos Pages + Input/Select/EmptyState]]
- [[_COMMUNITY_Marketing Homepage Sections|Marketing Homepage Sections]]
- [[_COMMUNITY_Admin Routes Wiring|Admin Routes Wiring]]
- [[_COMMUNITY_Client Nutrition Controller + ValidateApiError Utils|Client Nutrition Controller + Validate/ApiError Utils]]
- [[_COMMUNITY_My Plan Page + Card Component|My Plan Page + Card Component]]
- [[_COMMUNITY_Admin Users Controller|Admin Users Controller]]
- [[_COMMUNITY_Marketing HeaderFooter + Auth Layout|Marketing Header/Footer + Auth Layout]]
- [[_COMMUNITY_Admin Videos Controller|Admin Videos Controller]]
- [[_COMMUNITY_Client Routes Wiring|Client Routes Wiring]]
- [[_COMMUNITY_Admin Nutrition PlansTiers Pages + apiapiError libs|Admin Nutrition Plans/Tiers Pages + api/apiError libs]]
- [[_COMMUNITY_Video Upload Slot Flow (Cloudflare Stream)|Video Upload Slot Flow (Cloudflare Stream)]]
- [[_COMMUNITY_Admin Nutrition Plans Controller|Admin Nutrition Plans Controller]]
- [[_COMMUNITY_Client MeVideos Controllers|Client Me/Videos Controllers]]
- [[_COMMUNITY_Cloudflare Stream Webhook Route|Cloudflare Stream Webhook Route]]
- [[_COMMUNITY_Video Service (upload + signed URLs)|Video Service (upload + signed URLs)]]
- [[_COMMUNITY_Client Layout + useMe Hook + Badge|Client Layout + useMe Hook + Badge]]
- [[_COMMUNITY_Video TierClient Assignment (RLS+Controller+Migration)|Video Tier/Client Assignment (RLS+Controller+Migration)]]
- [[_COMMUNITY_Admin Foods Controller|Admin Foods Controller]]
- [[_COMMUNITY_Nutrition Plan Builder (New Plan Page)|Nutrition Plan Builder (New Plan Page)]]
- [[_COMMUNITY_Nutrition Plan Detail Page + Spinner|Nutrition Plan Detail Page + Spinner]]
- [[_COMMUNITY_Tiers Data Model (priceRLSseedcontrollers)|Tiers Data Model (price/RLS/seed/controllers)]]
- [[_COMMUNITY_Nutrition Service (macro scaling + swap)|Nutrition Service (macro scaling + swap)]]
- [[_COMMUNITY_Auth Middleware (Supabase JWTJWKS)|Auth Middleware (Supabase JWT/JWKS)]]
- [[_COMMUNITY_Button UI Component|Button UI Component]]
- [[_COMMUNITY_Login Page + Logout Button + Supabase Browser Client|Login Page + Logout Button + Supabase Browser Client]]
- [[_COMMUNITY_Nutrition Plan Item Swap (data model + validation)|Nutrition Plan Item Swap (data model + validation)]]
- [[_COMMUNITY_ProgramsWorkout Logs (phase 2) + RoleTier Middleware|Programs/Workout Logs (phase 2) + Role/Tier Middleware]]
- [[_COMMUNITY_Profiles Table + Admin Account Provisioning|Profiles Table + Admin Account Provisioning]]
- [[_COMMUNITY_Prisma Client Singleton + Seed Tiers Script|Prisma Client Singleton + Seed Tiers Script]]
- [[_COMMUNITY_Route Protection (proxy.ts + Supabase middleware)|Route Protection (proxy.ts + Supabase middleware)]]
- [[_COMMUNITY_Admin Foods Page + ErrorBanner|Admin Foods Page + ErrorBanner]]
- [[_COMMUNITY_Client Videos Page + Reveal Component|Client Videos Page + Reveal Component]]
- [[_COMMUNITY_Test Data Seeding Cross-References|Test Data Seeding Cross-References]]
- [[_COMMUNITY_Admin Tiers Controller|Admin Tiers Controller]]
- [[_COMMUNITY_seedTestVideos.js Script|seedTestVideos.js Script]]
- [[_COMMUNITY_seedTestClient.js Script|seedTestClient.js Script]]
- [[_COMMUNITY_Food ItemsAlternatives Data Model|Food Items/Alternatives Data Model]]
- [[_COMMUNITY_Root Layout (fontsmetadata)|Root Layout (fonts/metadata)]]
- [[_COMMUNITY_Admin Layout (pre-sidebar top nav)|Admin Layout (pre-sidebar top nav)]]
- [[_COMMUNITY_.claudelaunch.json Dev Config|.claude/launch.json Dev Config]]
- [[_COMMUNITY_Frontend ESLint Config|Frontend ESLint Config]]
- [[_COMMUNITY_Next.js Config|Next.js Config]]
- [[_COMMUNITY_PostCSS Config|PostCSS Config]]
- [[_COMMUNITY_Client my-plan Flow (controller+service)|Client my-plan Flow (controller+service)]]
- [[_COMMUNITY_Login Submit Handler + Supabase Client|Login Submit Handler + Supabase Client]]
- [[_COMMUNITY_.claude Launch Frontend Config Entry|.claude Launch Frontend Config Entry]]
- [[_COMMUNITY_Backend package.json Node|Backend package.json Node]]
- [[_COMMUNITY_Prisma DB Singleton|Prisma DB Singleton]]
- [[_COMMUNITY_Video Service createUploadSlot()|Video Service createUploadSlot()]]
- [[_COMMUNITY_Video Service assignVideo()|Video Service assignVideo()]]
- [[_COMMUNITY_next-env Types (AST dup)|next-env Types (AST dup)]]
- [[_COMMUNITY_next.config.ts Node (AST dup)|next.config.ts Node (AST dup)]]
- [[_COMMUNITY_AuthLayout Component|AuthLayout Component]]
- [[_COMMUNITY_LoginPage Component|LoginPage Component]]
- [[_COMMUNITY_MarketingLayout Component|MarketingLayout Component]]
- [[_COMMUNITY_Marketing HomePage Component|Marketing HomePage Component]]
- [[_COMMUNITY_About Section Component|About Section Component]]
- [[_COMMUNITY_Footer Component|Footer Component]]
- [[_COMMUNITY_Hero Section Component|Hero Section Component]]
- [[_COMMUNITY_Testimonials Component|Testimonials Component]]
- [[_COMMUNITY_Badge Component (AST dup)|Badge Component (AST dup)]]
- [[_COMMUNITY_ApiError Class (AST dup)|ApiError Class (AST dup)]]
- [[_COMMUNITY_file.svg (boilerplate icon)|file.svg (boilerplate icon)]]
- [[_COMMUNITY_globe.svg (boilerplate icon)|globe.svg (boilerplate icon)]]
- [[_COMMUNITY_next.svg (boilerplate icon)|next.svg (boilerplate icon)]]
- [[_COMMUNITY_vercel.svg (boilerplate icon)|vercel.svg (boilerplate icon)]]
- [[_COMMUNITY_window.svg (boilerplate icon)|window.svg (boilerplate icon)]]

## God Nodes (most connected - your core abstractions)
1. `CLAUDE.md - root project reference doc` - 24 edges
2. `compilerOptions` - 16 edges
3. `apiFetch()` - 14 edges
4. `ApiError` - 12 edges
5. `apiFetch()` - 11 edges
6. `proxy() Route Protection Function` - 10 edges
7. `is_admin() SQL Function` - 8 edges
8. `seedTestClient.js main()` - 8 edges
9. `ApiError Class` - 8 edges
10. `ClientVideosPage` - 8 edges

## Surprising Connections (you probably didn't know these)
- `proxy() Route Protection Function` --semantically_similar_to--> `requireRole (Role Gating Middleware Factory)`  [INFERRED] [semantically similar]
  frontend/src/proxy.ts → backend/src/middleware/requireRole.js
- `Rationale: tier gating must be data-driven, never hardcoded` --rationale_for--> `useMe hook (fetches /api/client/me)`  [INFERRED]
  CLAUDE.md → frontend/src/lib/useMe.ts
- `Rationale: Next.js 16 renamed Middleware to Proxy` --rationale_for--> `proxy() Route Protection Function`  [EXTRACTED]
  CLAUDE.md → frontend/src/proxy.ts
- `CLAUDE.md - root project reference doc` --references--> `apiFetch()`  [EXTRACTED]
  CLAUDE.md → frontend/src/lib/api.ts
- `CLAUDE.md - root project reference doc` --references--> `Button Component (variant/size/href polymorphic)`  [EXTRACTED]
  CLAUDE.md → frontend/src/components/ui/Button.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Soft-Delete via isActive Flag Pattern** — adminUsersController_remove, adminFoodsController_remove, adminNutritionPlansController_remove [INFERRED 0.85]
- **Admin-Only Account Provisioning (no public signup)** — supabaseAdmin_client, adminUsersController_create, seedAdmin_main [INFERRED 0.85]
- **Cloudflare Stream Video Pipeline (placeholder-credential handling)** — streamProvider_createDirectUploadUrl, adminVideosController_createUploadSlot, seedTestVideos_main [INFERRED 0.85]
- **Backend Auth & Tier Gating Pipeline** — auth_middleware_auth, require_role_middleware_requireRole, require_tier_feature_middleware_requireTierFeature, admin_routes_router, client_routes_router [EXTRACTED 1.00]
- **Backend Error Handling Pipeline** — api_error_ApiError, async_handler_asyncHandler, error_handler_middleware_errorHandler [EXTRACTED 1.00]
- **Video Upload -> Webhook -> Playback Flow** — video_service_createUploadSlot, video_service_markAssetReady, webhooks_routes_cloudflareStreamHandler, client_videos_controller_play, video_service_getSignedPlaybackUrlForClient [EXTRACTED 1.00]
- **Shared fetch-on-mount + suppressed react-hooks/set-state-in-effect pattern** — client_videos_page_ClientVideosPage, my_plan_page_MyPlanPage, admin_foods_page_AdminFoodsPage, admin_nutrition_plans_page_AdminNutritionPlansPage, admin_nutrition_plans_new_page_NewNutritionPlanPage, admin_tiers_page_AdminTiersPage, admin_users_page_AdminUsersPage, admin_videos_page_AdminVideosPage [EXTRACTED 1.00]
- **grid-template-rows 0fr→1fr expand/collapse animation reused across nav menu, food alternatives editor, and plan swap panel** — header_Header, admin_foods_page_AdminFoodsPage, my_plan_page_MyPlanPage [INFERRED 0.85]
- **Food-item library feeding the plan builder, which is then rendered back in both the admin detail view and the client my-plan view** — admin_foods_page_AdminFoodsPage, admin_nutrition_plans_new_page_NewNutritionPlanPage, admin_nutrition_plans_id_page_AdminNutritionPlanDetailPage, my_plan_page_MyPlanPage [INFERRED 0.80]
- **Supabase SSR Client Trio (Browser/Server/Middleware)** — supabaseclient_createClient, supabaseserver_createClient, supabasemiddleware_updateSession [EXTRACTED 0.95]
- **Authenticated Frontend-to-Backend API Call Chain** — supabaseclient_createClient, api_apiFetch, apierror_ApiError [EXTRACTED 0.90]
- **Shared Dashboard UI Primitives Library** — button_Button, card_Card, input_Input, select_Select, spinner_Spinner, emptystate_EmptyState, errorbanner_ErrorBanner [EXTRACTED 0.90]
- **Unused create-next-app placeholder icon assets** — file_svg, globe_svg, next_svg, vercel_svg, window_svg [INFERRED 0.60]

## Communities (86 total, 33 thin omitted)

### Community 0 - "Cross-Cutting Rationale & Shared Frontend Primitives"
Cohesion: 0.07
Nodes (41): ApiError class (typed status+code error), auth.js - Supabase JWT verification middleware, Button Component (variant/size/href polymorphic), Card Component (hoverable/featured props), CLAUDE.md - root project reference doc, EmptyState Component, ErrorBanner Component, Frontend ESLint Config (+33 more)

### Community 1 - "Backend package.json Dependencies"
Cohesion: 0.08
Nodes (25): dependencies, cors, dotenv, express, express-rate-limit, helmet, jose, morgan (+17 more)

### Community 2 - "Frontend package.json Dependencies"
Cohesion: 0.08
Nodes (25): dependencies, next, react, react-dom, @supabase/ssr, @supabase/supabase-js, devDependencies, eslint (+17 more)

### Community 3 - "Backend Config Layer (env/SupabaseAdmin/StreamProvider/seedAdmin)"
Cohesion: 0.13
Nodes (17): parsed, schema, { z }, ApiError, authHeaders(), cloudflareError(), createDirectUploadUrl(), deleteAsset() (+9 more)

### Community 4 - "Backend Routes & Auth/Tier Middleware Pipeline"
Cohesion: 0.14
Nodes (21): Admin Routes Router, ApiError Class, asyncHandler Wrapper, auth (Auth Middleware), Client Routes Router, list (Client Videos Controller), play (Client Videos Controller), errorHandler (Error Handler Middleware) (+13 more)

### Community 5 - "Express App Bootstrap (app.js/server.js/routes index)"
Cohesion: 0.10
Nodes (16): ApiError, adminRoutes, clientRoutes, express, webhookRoutes, app, cors, env (+8 more)

### Community 6 - "Frontend tsconfig Compiler Options"
Cohesion: 0.10
Nodes (19): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+11 more)

### Community 7 - "Dashboard Pages + apiFetch (Admin/Client)"
Cohesion: 0.18
Nodes (18): AdminFoodsPage, AdminLayout, AdminNutritionPlanDetailPage, scaleMacros(), NewNutritionPlanPage, AdminNutritionPlansPage, AdminTiersPage, AdminUsersPage (+10 more)

### Community 8 - "Admin Users/Videos Pages + Input/Select/EmptyState"
Cohesion: 0.14
Nodes (6): Video, Profile, Tier, Profile, statusVariant, Tier

### Community 9 - "Marketing Homepage Sections"
Cohesion: 0.18
Nodes (3): testimonials, Tiers, SectionHeadingProps

### Community 10 - "Admin Routes Wiring"
Cohesion: 0.17
Nodes (10): ApiError, auth, express, foodsController, nutritionPlansController, requireRole, router, tiersController (+2 more)

### Community 11 - "Client Nutrition Controller + Validate/ApiError Utils"
Cohesion: 0.18
Nodes (7): ApiError, asyncHandler, myPlan, nutritionService, swapItem, ApiError, ApiError

### Community 12 - "My Plan Page + Card Component"
Cohesion: 0.18
Nodes (6): FoodItem, Macros, Meal, Plan, PlanItem, CardProps

### Community 13 - "Admin Users Controller"
Cohesion: 0.18
Nodes (9): ApiError, asyncHandler, create, getById, list, prisma, remove, supabaseAdmin (+1 more)

### Community 14 - "Marketing Header/Footer + Auth Layout"
Cohesion: 0.22
Nodes (3): defaultActiveHref(), Header(), navLinks

### Community 15 - "Admin Videos Controller"
Cohesion: 0.20
Nodes (9): ApiError, assign, asyncHandler, createUploadSlot, list, prisma, remove, update (+1 more)

### Community 16 - "Client Routes Wiring"
Cohesion: 0.20
Nodes (8): ApiError, auth, express, meController, nutritionController, requireTierFeature, router, videosController

### Community 17 - "Admin Nutrition Plans/Tiers Pages + api/apiError libs"
Cohesion: 0.27
Nodes (4): apiFetch(), ApiError, PlanSummary, Tier

### Community 18 - "Video Upload Slot Flow (Cloudflare Stream)"
Cohesion: 0.24
Nodes (7): Express App Setup (app.js), Zod-validated Env Config, Server Bootstrap (server.js), cloudflareError() helper, createDirectUploadUrl(), getSignedPlaybackUrl(), video.service createUploadSlot() [external, unread this chunk]

### Community 19 - "Admin Nutrition Plans Controller"
Cohesion: 0.20
Nodes (9): ApiError, asyncHandler, create, getByClient, getById, list, prisma, remove (+1 more)

### Community 20 - "Client Me/Videos Controllers"
Cohesion: 0.22
Nodes (6): asyncHandler, me, asyncHandler, list, play, videoService

### Community 21 - "Cloudflare Stream Webhook Route"
Cohesion: 0.22
Nodes (7): ApiError, asyncHandler, crypto, env, express, router, videoService

### Community 22 - "Video Service (upload + signed URLs)"
Cohesion: 0.22
Nodes (3): ApiError, prisma, streamProvider

### Community 23 - "Client Layout + useMe Hook + Badge"
Cohesion: 0.28
Nodes (5): ClientLayout(), Me, useMe(), Variant, variants

### Community 24 - "Video Tier/Client Assignment (RLS+Controller+Migration)"
Cohesion: 0.25
Nodes (7): admin.videos assign(), admin.videos remove(), video_client_assignments Table, video_tier_assignments Table, videos Table, videos/video-assignment RLS Policies, video.service assignVideo() [external, unread this chunk]

### Community 25 - "Admin Foods Controller"
Cohesion: 0.22
Nodes (8): ApiError, asyncHandler, create, list, prisma, remove, setAlternatives, update

### Community 26 - "Nutrition Plan Builder (New Plan Page)"
Cohesion: 0.29
Nodes (6): Client, FoodItem, ItemDraft, makeEmptyItem(), makeEmptyMeal(), MealDraft

### Community 27 - "Nutrition Plan Detail Page + Spinner"
Cohesion: 0.25
Nodes (4): FoodItem, Meal, Plan, PlanItem

### Community 28 - "Tiers Data Model (price/RLS/seed/controllers)"
Cohesion: 0.29
Nodes (7): admin.tiers create(), client.me me(), tiers.price Column Addition, tiers Table (init migration), tiers RLS Policies, TIERS seed data (silver/gold feature flags), seedTiers.js main()

### Community 29 - "Nutrition Service (macro scaling + swap)"
Cohesion: 0.29
Nodes (5): scaleMacros(), ApiError, prisma, round1(), scaleMacros()

### Community 30 - "Auth Middleware (Supabase JWT/JWKS)"
Cohesion: 0.29
Nodes (6): ApiError, asyncHandler, env, JWKS, { jwtVerify, createRemoteJWKSet }, prisma

### Community 31 - "Button UI Component"
Cohesion: 0.29
Nodes (5): ButtonProps, Size, sizes, Variant, variants

### Community 33 - "Nutrition Plan Item Swap (data model + validation)"
Cohesion: 0.43
Nodes (6): admin.nutritionPlans create(), nutrition_plan_items Table, nutrition_plan_meals Table, nutrition_plans Table, nutrition.service swapPlanItem() [external, unread this chunk], nutrition_plans/meals/items RLS Policies

### Community 34 - "Programs/Workout Logs (phase 2) + Role/Tier Middleware"
Cohesion: 0.29
Nodes (7): requireRole middleware [external, unread this chunk], requireTierFeature middleware [external, unread this chunk], program_exercises Table, programs Table, workout_logs Table, is_admin() SQL Function, programs/program_exercises/workout_logs RLS Policies (phase 2)

### Community 35 - "Profiles Table + Admin Account Provisioning"
Cohesion: 0.33
Nodes (6): admin.users create(), admin.users emailMap(), profiles Table, profiles RLS Policies, seedAdmin.js main(), supabaseAdmin Service-Role Client

### Community 36 - "Prisma Client Singleton + Seed Tiers Script"
Cohesion: 0.29
Nodes (4): prisma, { PrismaClient }, prisma, TIERS

### Community 37 - "Route Protection (proxy.ts + Supabase middleware)"
Cohesion: 0.48
Nodes (5): config, isAdminRoute(), isClientRoute(), proxy(), updateSession()

### Community 40 - "Test Data Seeding Cross-References"
Cohesion: 0.47
Nodes (5): admin.tiers list(), admin.users list(), seedTestClient.js ensureFood() helper, seedTestClient.js main(), seedTestVideos.js main()

### Community 41 - "Admin Tiers Controller"
Cohesion: 0.33
Nodes (5): asyncHandler, create, list, prisma, update

### Community 42 - "seedTestVideos.js Script"
Cohesion: 0.40
Nodes (5): api(), { createClient }, main(), prisma, supabase

### Community 43 - "seedTestClient.js Script"
Cohesion: 0.50
Nodes (4): api(), { createClient }, main(), supabase

### Community 44 - "Food Items/Alternatives Data Model"
Cohesion: 0.40
Nodes (4): admin.foods setAlternatives(), food_alternatives Table, food_items Table, food_items/food_alternatives RLS Policies

## Ambiguous Edges - Review These
- `seedTestClient.js main()` → `seedTestVideos.js main()`  [AMBIGUOUS]
  backend/scripts/seedTestVideos.js · relation: references
- `admin.foods remove()` → `admin.videos remove()`  [AMBIGUOUS]
  backend/src/controllers/admin.videos.controller.js · relation: conceptually_related_to
- `CLAUDE.md - root project reference doc` → `PLAN_WEBSITE.md - backend+web plan doc`  [AMBIGUOUS]
  PLAN_WEBSITE.md · relation: conceptually_related_to

## Knowledge Gaps
- **275 isolated node(s):** `version`, `configurations`, `name`, `version`, `private` (+270 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **33 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **What is the exact relationship between `seedTestClient.js main()` and `seedTestVideos.js main()`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
- **What is the exact relationship between `admin.foods remove()` and `admin.videos remove()`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **What is the exact relationship between `CLAUDE.md - root project reference doc` and `PLAN_WEBSITE.md - backend+web plan doc`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._
- **Why does `router` connect `Backend Routes & Auth/Tier Middleware Pipeline` to `Express App Bootstrap (app.js/server.js/routes index)`?**
  _High betweenness centrality (0.189) - this node is a cross-community bridge._
- **Why does `scaleMacros()` connect `Nutrition Service (macro scaling + swap)` to `Nutrition Plan Detail Page + Spinner`?**
  _High betweenness centrality (0.185) - this node is a cross-community bridge._
- **What connects `version`, `configurations`, `name` to the rest of the system?**
  _283 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Cross-Cutting Rationale & Shared Frontend Primitives` be split into smaller, more focused modules?**
  _Cohesion score 0.06707317073170732 - nodes in this community are weakly interconnected._