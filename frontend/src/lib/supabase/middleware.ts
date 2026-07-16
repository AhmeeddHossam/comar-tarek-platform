import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie on every request and returns both
// the (possibly refreshed) user and the response object that must be
// returned from proxy.ts so the refreshed cookies actually get set.
//
// Accepts an optional `initialResponse` so it can layer on top of a response
// next-intl's middleware already produced (e.g. its locale rewrite headers)
// instead of discarding them — every time `setAll` rebuilds the response
// object it copies the prior response's headers forward first.
export async function updateSession(request: NextRequest, initialResponse?: NextResponse) {
  let response = initialResponse ?? NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          const refreshed = NextResponse.next({ request });
          response.headers.forEach((value, key) => refreshed.headers.set(key, value));
          response = refreshed;
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // IMPORTANT: do not remove — this call is what actually refreshes the
  // session/writes the new cookies via setAll above.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return { response, supabase, user };
}
