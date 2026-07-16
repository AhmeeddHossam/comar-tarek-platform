"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { createClient } from "@/lib/supabase/client";

export type Me = {
  id: string;
  role: "admin" | "client";
  name: string | null;
  avatarUrl: string | null;
  tier: { id: string; key: string; name: string; featureFlags: Record<string, boolean> } | null;
};

const ME_UPDATED_EVENT = "me:updated";

// Call after a successful PATCH /api/client/me so every independent useMe()
// instance on the page (header, sidebar, profile form) refetches and reflects
// the change immediately, without a full reload.
export function notifyMeUpdated() {
  window.dispatchEvent(new Event(ME_UPDATED_EVENT));
}

// GET /api/client/me works for any authenticated user regardless of role
// (only `auth` middleware, no role/tier gate) — used by both dashboards to
// get role + tier feature flags for nav/gating decisions. Checks for a
// Supabase session first so this is also safe to call from anonymous-visitor
// surfaces (the marketing header) without firing a doomed 401 request.
export function useMe() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      setMe(null);
      setLoading(false);
      return;
    }

    try {
      setMe(await apiFetch<Me>("/api/client/me"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      await load();
    })();

    function onUpdated() {
      if (!cancelled) load();
    }
    window.addEventListener(ME_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(ME_UPDATED_EVENT, onUpdated);
    };
  }, [load]);

  return { me, loading, error, refresh: load };
}
