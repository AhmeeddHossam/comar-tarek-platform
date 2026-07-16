"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";

type Tier = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  price: string | null;
  featureFlags: Record<string, boolean>;
  isActive: boolean;
};

export default function AdminTiersPage() {
  const t = useTranslations("adminTiers");
  const tCommon = useTranslations("dashboardCommon");
  const [tiers, setTiers] = useState<Tier[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const savedTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Tier[]>("/api/admin/tiers");
      setTiers(data);
      setPriceDrafts(Object.fromEntries(data.map((tier) => [tier.id, tier.price ?? ""])));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load tiers.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  function flashSaved(tierId: string) {
    setSavedId(tierId);
    if (savedTimeout.current) clearTimeout(savedTimeout.current);
    savedTimeout.current = setTimeout(() => setSavedId(null), 1800);
  }

  async function savePrice(tier: Tier) {
    setSavingId(tier.id);
    try {
      const raw = priceDrafts[tier.id];
      const price = raw === "" ? null : Number(raw);
      await apiFetch(`/api/admin/tiers/${tier.id}`, {
        method: "PATCH",
        body: JSON.stringify({ price }),
      });
      await load();
      flashSaved(tier.id);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save price.");
    } finally {
      setSavingId(null);
    }
  }

  async function toggleFlag(tier: Tier, flag: string) {
    setSavingId(tier.id);
    try {
      await apiFetch(`/api/admin/tiers/${tier.id}`, {
        method: "PATCH",
        body: JSON.stringify({ featureFlags: { ...tier.featureFlags, [flag]: !tier.featureFlags[flag] } }),
      });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to update feature flag.");
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <Spinner label={tCommon("loading")} />;
  if (error) return <ErrorBanner>{error}</ErrorBanner>;

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>
      </Reveal>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {tiers?.map((tier, i) => (
          <Reveal key={tier.key} delay={i * 100}>
            <Card featured={tier.key === "gold"}>
              <h2 className="font-heading text-xl font-bold text-accent-gold">{tier.name}</h2>
              <p className="text-sm text-secondary/60">{tier.description}</p>

              <div className="mt-4 flex items-center gap-2">
                <span className="text-sm text-secondary/70">{t("priceLabel")}</span>
                <Input
                  type="number"
                  value={priceDrafts[tier.id] ?? ""}
                  onChange={(e) => setPriceDrafts({ ...priceDrafts, [tier.id]: e.target.value })}
                  placeholder={t("notSet")}
                  className="w-24! py-1"
                  dir="ltr"
                />
                <Button size="sm" variant="outline" onClick={() => savePrice(tier)} disabled={savingId === tier.id}>
                  {savingId === tier.id ? tCommon("saving") : tCommon("save")}
                </Button>
                <span
                  className={`text-xs text-accent-gold transition-opacity duration-300 ${
                    savedId === tier.id ? "opacity-100" : "opacity-0"
                  }`}
                >
                  {tCommon("saved")}
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {Object.entries(tier.featureFlags).map(([flag, enabled]) => (
                  <label
                    key={flag}
                    className="flex cursor-pointer items-center gap-2 text-sm text-secondary/80 transition-colors duration-200 hover:text-secondary"
                  >
                    <input
                      type="checkbox"
                      checked={enabled}
                      disabled={savingId === tier.id}
                      onChange={() => toggleFlag(tier, flag)}
                      className="accent-accent-gold"
                    />
                    {flag}
                  </label>
                ))}
              </div>
            </Card>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
