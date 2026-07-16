import { API_BASE, SUPABASE_URL, SUPABASE_ANON_KEY } from "./credentials";

// These specs create/tear down their own throwaway fixtures through the real
// API (never mocked) — same "prove the real thing works" philosophy as the
// backend Jest suite (see backend/tests/), just for the pieces a UI flow needs.

export async function signIn(email: string, password: string): Promise<string> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) throw new Error(`Sign-in failed for ${email}: ${res.status} ${await res.text()}`);
  const data = await res.json();
  return data.access_token as string;
}

async function api(token: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = res.status === 204 ? null : await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

export async function getSilverTierId(adminToken: string): Promise<string> {
  const tiers = await api(adminToken, "GET", "/api/admin/tiers");
  const silver = tiers.find((t: { key: string }) => t.key === "silver");
  if (!silver) throw new Error("Silver tier not found — run backend/scripts/seedTiers.js first");
  return silver.id;
}

export async function getGoldTierId(adminToken: string): Promise<string> {
  const tiers = await api(adminToken, "GET", "/api/admin/tiers");
  const gold = tiers.find((t: { key: string }) => t.key === "gold");
  if (!gold) throw new Error("Gold tier not found — run backend/scripts/seedTiers.js first");
  return gold.id;
}

export async function createThrowawayClient(
  adminToken: string,
  { email, password, name, tierId }: { email: string; password: string; name: string; tierId: string }
): Promise<string> {
  const user = await api(adminToken, "POST", "/api/admin/users", { email, password, name, role: "client", tierId });
  return user.id as string;
}

export async function deactivateUser(adminToken: string, userId: string): Promise<void> {
  await api(adminToken, "DELETE", `/api/admin/users/${userId}`);
}
