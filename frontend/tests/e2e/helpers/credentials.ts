// Real, documented test accounts from CLAUDE.md §8 — this project's dev/test
// Supabase project intentionally uses these as its standing manual/E2E
// verification accounts. Passwords come from frontend/.env.local (gitignored,
// loaded by playwright.config.ts), never hardcoded — see .env.example.
export const ADMIN = { email: "admin_ahmed@comartarek.com", password: process.env.E2E_ADMIN_PASSWORD ?? "" };
export const GOLD_CLIENT = { email: "test_client@comartarek.com", password: process.env.E2E_GOLD_CLIENT_PASSWORD ?? "" };

export const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;
