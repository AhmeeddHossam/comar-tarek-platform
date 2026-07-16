"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";
import DirectionalArrow from "@/components/ui/DirectionalArrow";

type Client = { id: string; role: string; name: string | null; email: string | null };
type FoodItem = { id: string; name: string; category: string | null };

type ItemDraft = { key: string; foodItemId: string; grams: string };
type MealDraft = { key: string; name: string; items: ItemDraft[] };

function makeEmptyItem(nextKey: () => string): ItemDraft {
  return { key: nextKey(), foodItemId: "", grams: "" };
}

function makeEmptyMeal(nextKey: () => string): MealDraft {
  return { key: nextKey(), name: "", items: [makeEmptyItem(nextKey)] };
}

export default function NewNutritionPlanPage() {
  const t = useTranslations("adminNutritionPlans");
  const router = useRouter();
  const keyCounter = useRef(0);
  const nextKey = useCallback(() => String(keyCounter.current++), []);

  const [clients, setClients] = useState<Client[]>([]);
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [meals, setMeals] = useState<MealDraft[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [usersData, foodsData] = await Promise.all([
        apiFetch<Client[]>("/api/admin/users"),
        apiFetch<FoodItem[]>("/api/admin/foods"),
      ]);
      const clientList = usersData.filter((u) => u.role === "client");
      setClients(clientList);
      setFoods(foodsData);
      setClientId((c) => c || clientList[0]?.id || "");
      setMeals((m) => (m.length ? m : [makeEmptyMeal(nextKey)]));
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Failed to load clients/foods.");
    } finally {
      setLoading(false);
    }
  }, [nextKey]);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  function addMeal() {
    setMeals((m) => [...m, makeEmptyMeal(nextKey)]);
  }

  function removeMeal(mealKey: string) {
    setMeals((m) => m.filter((meal) => meal.key !== mealKey));
  }

  function updateMealName(mealKey: string, name: string) {
    setMeals((m) => m.map((meal) => (meal.key === mealKey ? { ...meal, name } : meal)));
  }

  function addItem(mealKey: string) {
    setMeals((m) =>
      m.map((meal) => (meal.key === mealKey ? { ...meal, items: [...meal.items, makeEmptyItem(nextKey)] } : meal))
    );
  }

  function removeItem(mealKey: string, itemKey: string) {
    setMeals((m) =>
      m.map((meal) =>
        meal.key === mealKey ? { ...meal, items: meal.items.filter((i) => i.key !== itemKey) } : meal
      )
    );
  }

  function updateItem(mealKey: string, itemKey: string, field: "foodItemId" | "grams", value: string) {
    setMeals((m) =>
      m.map((meal) =>
        meal.key === mealKey
          ? { ...meal, items: meal.items.map((i) => (i.key === itemKey ? { ...i, [field]: value } : i)) }
          : meal
      )
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!clientId) {
      setSubmitError(t("chooseClientError"));
      return;
    }
    if (!title.trim()) {
      setSubmitError(t("giveTitleError"));
      return;
    }
    const cleanMeals = meals
      .filter((m) => m.name.trim())
      .map((m, order) => ({
        name: m.name.trim(),
        order,
        items: m.items
          .filter((i) => i.foodItemId && i.grams)
          .map((i) => ({ foodItemId: i.foodItemId, grams: Number(i.grams) })),
      }))
      .filter((m) => m.items.length > 0);

    if (cleanMeals.length === 0) {
      setSubmitError(t("addMealError"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<{ id: string }>("/api/admin/nutrition-plans", {
        method: "POST",
        body: JSON.stringify({ clientId, title: title.trim(), meals: cleanMeals }),
      });
      router.push(`/admin/nutrition-plans/${created.id}`);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Failed to create plan.");
      setSubmitting(false);
    }
  }

  if (loading) return <Spinner label={t("loading")} />;
  if (loadError) return <ErrorBanner>{loadError}</ErrorBanner>;

  return (
    <div>
      <Reveal>
        <Link
          href="/admin/nutrition-plans"
          className="flex w-fit items-center gap-1 text-sm text-secondary/60 transition-colors duration-200 hover:text-accent-gold"
        >
          <DirectionalArrow direction="back" /> {t("backToPlans")}
        </Link>

        <h1 className="mt-2 font-heading text-3xl font-bold">{t("newPlanHeading")}</h1>
      </Reveal>

      <form onSubmit={handleSubmit} className="mt-6 space-y-6">
        <Reveal delay={80}>
          <div className="grid gap-4 rounded-lg border border-secondary/10 bg-secondary/5 p-6 transition-colors duration-300 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm text-secondary/70">{t("clientLabel")}</label>
              <Select value={clientId} onChange={(e) => setClientId(e.target.value)}>
                {clients.length === 0 && <option value="">{t("noClientsYet")}</option>}
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || c.email || c.id}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label className="mb-1 block text-sm text-secondary/70">{t("planTitleLabel")}</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("planTitlePlaceholder")} />
            </div>
          </div>
        </Reveal>

        <div className="space-y-4">
          {meals.map((meal, mealIndex) => (
            <Reveal key={meal.key} delay={160 + mealIndex * 60}>
              <Card>
                <div className="flex items-center gap-3">
                  <Input
                    value={meal.name}
                    onChange={(e) => updateMealName(meal.key, e.target.value)}
                    placeholder={t("mealNamePlaceholder")}
                    className="flex-1 font-semibold"
                  />
                  {meals.length > 1 && (
                    <Button type="button" size="sm" variant="danger" onClick={() => removeMeal(meal.key)}>
                      {t("removeMeal")}
                    </Button>
                  )}
                </div>

                <div className="mt-4 space-y-3">
                  {meal.items.map((item) => (
                    <div key={item.key} className="flex items-center gap-3">
                      <Select
                        value={item.foodItemId}
                        onChange={(e) => updateItem(meal.key, item.key, "foodItemId", e.target.value)}
                        className="flex-1"
                      >
                        <option value="">{t("chooseFood")}</option>
                        {foods.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </Select>
                      <Input
                        type="number"
                        value={item.grams}
                        onChange={(e) => updateItem(meal.key, item.key, "grams", e.target.value)}
                        placeholder={t("gramsPlaceholder")}
                        className="w-28!"
                      />
                      {meal.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(meal.key, item.key)}
                          aria-label={t("removeFood")}
                          className="rounded-md border border-secondary/20 px-2 py-2 text-xs text-secondary/60 transition-colors duration-200 hover:border-accent-red hover:text-accent-red"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <Button type="button" size="sm" variant="outline" onClick={() => addItem(meal.key)} className="mt-3">
                  {t("addFood")}
                </Button>
              </Card>
            </Reveal>
          ))}
        </div>

        <Button type="button" variant="outline" onClick={addMeal}>
          {t("addMeal")}
        </Button>

        {submitError && <ErrorBanner>{submitError}</ErrorBanner>}

        <div>
          <Button type="submit" disabled={submitting}>
            {submitting ? t("creating") : t("createPlan")}
          </Button>
        </div>
      </form>
    </div>
  );
}
