"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";

type PlanSummary = {
  id: string;
  title: string;
  isActive: boolean;
  client: { id: string; name: string | null };
  meals: { id: string; items: { id: string }[] }[];
};

export default function AdminNutritionPlansPage() {
  const t = useTranslations("adminNutritionPlans");
  const tCommon = useTranslations("dashboardCommon");
  const [plans, setPlans] = useState<PlanSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPlans(await apiFetch<PlanSummary[]>("/api/admin/nutrition-plans"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load nutrition plans.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <div>
      <Reveal className="flex items-center justify-between">
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>
        <Button href="/admin/nutrition-plans/new">{t("newPlan")}</Button>
      </Reveal>

      <Reveal delay={100} className="mt-6">
        {loading && <Spinner label={t("loading")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {plans && plans.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {plans && plans.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-secondary/10">
            <table className="w-full text-start text-sm">
              <thead className="bg-secondary/5 text-secondary/60">
                <tr>
                  <th className="px-4 py-3">{t("colClient")}</th>
                  <th className="px-4 py-3">{t("colTitle")}</th>
                  <th className="px-4 py-3">{t("colMeals")}</th>
                  <th className="px-4 py-3">{t("colActive")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => (
                  <tr key={plan.id} className="border-t border-secondary/10 transition-colors duration-200 hover:bg-secondary/5">
                    <td className="px-4 py-3">{plan.client.name || plan.client.id}</td>
                    <td className="px-4 py-3">{plan.title}</td>
                    <td className="px-4 py-3">{plan.meals.length}</td>
                    <td className="px-4 py-3">
                      <Badge variant={plan.isActive ? "green" : "neutral"}>
                        {plan.isActive ? tCommon("active") : tCommon("inactive")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/admin/nutrition-plans/${plan.id}`}
                        className="font-semibold text-accent-gold transition-colors duration-200 hover:brightness-110 hover:underline"
                      >
                        {t("view")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
