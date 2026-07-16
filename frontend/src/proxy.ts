import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { updateSession } from "@/lib/supabase/middleware";

const handleI18nRouting = createMiddleware(routing);

// Client-facing protected pages live at these top-level paths (no route-group
// prefix shows up in the URL, so we match on the actual pathname) — locale
// prefix already stripped by the time these run, see `stripLocale` below.
function isClientRoute(pathname: string) {
  return pathname === "/my-plan" || pathname === "/profile" || pathname === "/progress";
}

function isAdminRoute(pathname: string) {
  return pathname.startsWith("/admin");
}

// Reachable by ANY authenticated user regardless of role — the shared
// post-login landing page (role-adaptive content, see app/[locale]/home).
function isAuthRoute(pathname: string) {
  return pathname === "/home";
}

function localeOf(pathname: string): string {
  const segment = pathname.split("/")[1];
  return (routing.locales as readonly string[]).includes(segment) ? segment : routing.defaultLocale;
}

function stripLocale(pathname: string, locale: string): string {
  if (locale === routing.defaultLocale && !pathname.startsWith(`/${locale}`)) {
    return pathname;
  }
  const stripped = pathname.slice(`/${locale}`.length);
  return stripped === "" ? "/" : stripped;
}

// Only the non-default locale gets a URL prefix (localePrefix: "as-needed").
function localizedPath(locale: string, path: string): string {
  return locale === routing.defaultLocale ? path : `/${locale}${path}`;
}

// Named `proxy.ts` per Next.js 16 convention — "Middleware" was renamed to
// "Proxy" in this version (same functionality, `middleware.ts` still works
// but is deprecated and logs a build warning).
export async function proxy(request: NextRequest) {
  const intlResponse = handleI18nRouting(request);

  // next-intl wants to redirect to add/remove/canonicalize a locale prefix —
  // honor that before running any auth logic.
  if (intlResponse.headers.get("location")) {
    return intlResponse;
  }

  const { response, supabase, user } = await updateSession(request, intlResponse);
  const { pathname } = request.nextUrl;
  const locale = localeOf(pathname);
  const path = stripLocale(pathname, locale);

  const needsAuth = isClientRoute(path) || isAdminRoute(path) || isAuthRoute(path);

  if (!user) {
    if (needsAuth) {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(locale, "/login");
      return NextResponse.redirect(url);
    }
    return response;
  }

  // Logged in — role-gate admin vs. client areas. Read profiles.role via the
  // authenticated Supabase client (RLS lets a user read their own row).
  if (needsAuth || path === "/login") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    const role = profile?.role;

    // Both roles land on the same shared "/home" after logging in — it
    // adapts its own content by role, so no branching needed here.
    if (path === "/login") {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(locale, "/home");
      return NextResponse.redirect(url);
    }

    // Wrong role on either exclusive section bounces back to "/home" (not
    // straight into the other role's section) — "/home" is where the correct
    // next step (My Plan vs. Dashboard) is always offered.
    if (isAdminRoute(path) && role !== "admin") {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(locale, "/home");
      return NextResponse.redirect(url);
    }

    if (isClientRoute(path) && role !== "client") {
      const url = request.nextUrl.clone();
      url.pathname = localizedPath(locale, "/home");
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export const config = {
  // next-intl's recommended matcher: skip API routes (none in this Next.js
  // app — the real API is the separate Express backend), Next internals, and
  // any path containing a dot (static assets like favicon.ico, *.svg).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
