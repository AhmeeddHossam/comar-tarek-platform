"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";
import Eyebrow from "@/components/ui/Eyebrow";

type TierStats = {
  id: string;
  key: string;
  name: string;
  price: number | null;
  priceIsSet: boolean;
  clientCount: number;
  activeClientCount: number;
  revenue: number;
};

type DashboardStats = {
  totalClients: number;
  totalActiveClients: number;
  totalRevenue: number;
  tiers: TierStats[];
  topTierId: string | null;
};

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <p className="text-sm text-secondary/60">{label}</p>
      <p className="mt-1 font-heading text-3xl font-bold text-accent-gold">{value}</p>
    </Card>
  );
}

// Hand-rolled proportional bar (0–100% of the max value across tiers for
// that same metric) — deliberately not a charting library, to keep the
// bundle light and match this app's existing hand-rolled animation style.
function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-secondary/10">
      <div
        className="h-full rounded-full bg-accent-gold transition-all duration-700 ease-out"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export default function AdminDashboardPage() {
  const t = useTranslations("adminDashboard");
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const formatEGP = useCallback((n: number) => `${n.toLocaleString()} ${t("egpSuffix")}`, [t]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStats(await apiFetch<DashboardStats>("/api/admin/dashboard/stats"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load dashboard stats.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Standard fetch-on-mount pattern: `load` synchronously resets
    // loading/error state before its first `await`, which the
    // react-hooks/set-state-in-effect rule flags — there's no better
    // alternative for a plain REST fetch, so this is an intentional,
    // understood suppression (see my-plan/page.tsx's VideosSection too).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (loading) return <Spinner label={t("loadingDashboard")} />;
  if (error) return <ErrorBanner>{error}</ErrorBanner>;
  if (!stats) return null;

  const maxRevenue = Math.max(0, ...stats.tiers.map((tier) => tier.revenue));
  const maxActiveClients = Math.max(0, ...stats.tiers.map((tier) => tier.activeClientCount));

  return (
    <div>
      <Reveal>
        <Eyebrow>{t("eyebrow")}</Eyebrow>
        <h1 className="mt-1 font-heading text-3xl font-bold">{t("heading")}</h1>
      </Reveal>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Reveal>
          <StatCard label={t("totalClients")} value={String(stats.totalClients)} />
        </Reveal>
        <Reveal delay={80}>
          <StatCard label={t("activeClients")} value={String(stats.totalActiveClients)} />
        </Reveal>
        <Reveal delay={160}>
          <StatCard label={t("totalRevenue")} value={formatEGP(stats.totalRevenue)} />
        </Reveal>
      </div>

      <Reveal delay={240} className="mt-8">
        <h2 className="font-heading text-xl font-semibold">{t("byTier")}</h2>
      </Reveal>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {stats.tiers.map((tier, i) => (
          <Reveal key={tier.id} delay={280 + i * 100}>
            <Card featured={tier.id === stats.topTierId}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-heading text-lg font-bold text-accent-gold">{tier.name}</h3>
                {tier.id === stats.topTierId && <Badge variant="gold">{t("topTier")}</Badge>}
              </div>

              <p className="mt-1 text-sm text-secondary/60">
                {t("clientsSummary", { active: tier.activeClientCount, total: tier.clientCount })}
              </p>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-secondary/60">
                  <span>{t("activeClientsLabel")}</span>
                  <span>{tier.activeClientCount}</span>
                </div>
                <div className="mt-1">
                  <Bar value={tier.activeClientCount} max={maxActiveClients} />
                </div>
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between text-xs text-secondary/60">
                  <span>{t("revenue")}</span>
                  {tier.priceIsSet && <span>{formatEGP(tier.revenue)}</span>}
                </div>
                {tier.priceIsSet ? (
                  <div className="mt-1">
                    <Bar value={tier.revenue} max={maxRevenue} />
                  </div>
                ) : (
                  <p className="mt-1 text-xs text-accent-red">{t("setPriceHint")}</p>
                )}
              </div>
            </Card>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
