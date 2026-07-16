"use client";

import { useEffect, useState, use } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";
import DirectionalArrow from "@/components/ui/DirectionalArrow";

type FoodItem = {
  id: string;
  name: string;
  servingSizeGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type PlanItem = {
  id: string;
  grams: number;
  foodItem: FoodItem;
  originalFoodItem: FoodItem;
  swappedAt: string | null;
};

type Meal = { id: string; name: string; order: number; items: PlanItem[] };

type Plan = {
  id: string;
  title: string;
  isActive: boolean;
  client: { id: string; name: string | null };
  meals: Meal[];
};

function scaleMacros(food: FoodItem, grams: number) {
  const ratio = grams / food.servingSizeGrams;
  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    calories: round1(food.calories * ratio),
    proteinG: round1(food.proteinG * ratio),
    carbsG: round1(food.carbsG * ratio),
    fatG: round1(food.fatG * ratio),
  };
}

export default function AdminNutritionPlanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("adminNutritionPlans");
  const tCommon = useTranslations("dashboardCommon");
  const tMacro = useTranslations("clientMyPlan");
  const { id } = use(params);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Plan>(`/api/admin/nutrition-plans/${id}`)
      .then(setPlan)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load plan."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spinner label={t("loadingPlan")} />;
  if (error) return <ErrorBanner>{error}</ErrorBanner>;
  if (!plan) return null;

  return (
    <div>
      <Reveal>
        <Link
          href="/admin/nutrition-plans"
          className="flex w-fit items-center gap-1 text-sm text-secondary/60 transition-colors duration-200 hover:text-accent-gold"
        >
          <DirectionalArrow direction="back" /> {t("backToPlans")}
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl font-bold">{plan.title}</h1>
          <Badge variant={plan.isActive ? "green" : "neutral"}>
            {plan.isActive ? tCommon("active") : tCommon("inactive")}
          </Badge>
        </div>
        <p className="text-secondary/60">
          {t("clientLabel")}: {plan.client.name || plan.client.id}
        </p>
      </Reveal>

      <div className="mt-8 space-y-6">
        {plan.meals.map((meal, i) => (
          <Reveal key={meal.id} delay={i * 80}>
            <Card>
              <h2 className="font-heading text-xl font-semibold text-accent-gold">{meal.name}</h2>
              <div className="mt-4 space-y-2">
                {meal.items.map((item) => {
                  const macros = scaleMacros(item.foodItem, item.grams);
                  return (
                    <div
                      key={item.id}
                      className="rounded-md border border-secondary/10 bg-primary p-3 text-sm transition-colors duration-200 hover:border-secondary/20"
                    >
                      <p className="font-semibold">
                        {item.foodItem.name} <span className="font-normal text-secondary/50">({item.grams}g)</span>
                      </p>
                      <div className="mt-1 flex flex-wrap gap-3 text-xs text-secondary/70">
                        <span>{macros.calories} {tMacro("kcal")}</span>
                        <span>{macros.proteinG}g {tMacro("protein")}</span>
                        <span>{macros.carbsG}g {tMacro("carbs")}</span>
                        <span>{macros.fatG}g {tMacro("fat")}</span>
                      </div>
                      {item.swappedAt && (
                        <p className="mt-1 text-xs text-secondary/50">
                          {t("swappedFrom", { name: item.originalFoodItem.name })}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
