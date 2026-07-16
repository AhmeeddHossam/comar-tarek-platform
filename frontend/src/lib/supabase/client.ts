import { createBrowserClient } from "@supabase/ssr";

// Browser-side Supabase client — used in Client Components (login form,
// dashboard data fetching, session access for the Authorization header).
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
