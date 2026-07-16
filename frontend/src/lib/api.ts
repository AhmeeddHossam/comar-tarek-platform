"use client";

import { createClient } from "@/lib/supabase/client";
import { ApiError } from "@/lib/apiError";

const API_URL = process.env.NEXT_PUBLIC_API_URL;

// Attaches the current Supabase session's access token as a Bearer header
// to every call to the Express API — the single place that happens, so
// every dashboard fetch goes through this instead of raw fetch().
export async function apiFetch<T = unknown>(path: string, options: RequestInit = {}): Promise<T> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
      ...options.headers,
    },
  });

  const isNoContent = res.status === 204;
  let body: unknown = null;
  if (!isNoContent) {
    try {
      body = await res.json();
    } catch {
      body = null;
    }
  }

  if (!res.ok) {
    const errorBody = body as { error?: { message?: string; code?: string } } | null;
    throw new ApiError(res.status, errorBody?.error?.message || res.statusText || "Request failed", errorBody?.error?.code);
  }

  return body as T;
}
