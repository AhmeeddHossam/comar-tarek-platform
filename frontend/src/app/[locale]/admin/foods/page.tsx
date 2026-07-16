"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";

type FoodItem = {
  id: string;
  name: string;
  servingSizeGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  category: string | null;
  alternativesFrom: { alternativeFoodItemId: string; alternativeFoodItem: { id: string; name: string } }[];
};

const emptyForm = {
  name: "",
  servingSizeGrams: "100",
  calories: "",
  proteinG: "",
  carbsG: "",
  fatG: "",
  category: "",
};

export default function AdminFoodsPage() {
  const t = useTranslations("adminFoods");
  const tCommon = useTranslations("dashboardCommon");
  const [foods, setFoods] = useState<FoodItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState(emptyForm);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingAltsFor, setEditingAltsFor] = useState<string | null>(null);
  const [altDraft, setAltDraft] = useState<Set<string>>(new Set());
  const [savingAlts, setSavingAlts] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<FoodItem[]>("/api/admin/foods");
      setFoods(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load foods.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await apiFetch("/api/admin/foods", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          servingSizeGrams: Number(form.servingSizeGrams),
          calories: Number(form.calories),
          proteinG: Number(form.proteinG),
          carbsG: Number(form.carbsG),
          fatG: Number(form.fatG),
          category: form.category || null,
        }),
      });
      setForm(emptyForm);
      await load();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Failed to create food.");
    } finally {
      setCreating(false);
    }
  }

  function startEditAlts(food: FoodItem) {
    setEditingAltsFor(editingAltsFor === food.id ? null : food.id);
    setAltDraft(new Set(food.alternativesFrom.map((a) => a.alternativeFoodItemId)));
  }

  async function saveAlts(foodId: string) {
    setSavingAlts(true);
    try {
      await apiFetch(`/api/admin/foods/${foodId}/alternatives`, {
        method: "PATCH",
        body: JSON.stringify({ alternativeFoodItemIds: Array.from(altDraft) }),
      });
      setEditingAltsFor(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save alternatives.");
    } finally {
      setSavingAlts(false);
    }
  }

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>

        <form
          onSubmit={handleCreate}
          className="mt-6 grid gap-3 rounded-lg border border-secondary/10 bg-secondary/5 p-6 transition-colors duration-300 md:grid-cols-4 lg:grid-cols-7"
        >
          <Input required placeholder={t("namePlaceholder")} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input
            required
            type="number"
            placeholder={t("servingPlaceholder")}
            value={form.servingSizeGrams}
            onChange={(e) => setForm({ ...form, servingSizeGrams: e.target.value })}
          />
          <Input
            required
            type="number"
            placeholder={t("caloriesPlaceholder")}
            value={form.calories}
            onChange={(e) => setForm({ ...form, calories: e.target.value })}
          />
          <Input
            required
            type="number"
            placeholder={t("proteinPlaceholder")}
            value={form.proteinG}
            onChange={(e) => setForm({ ...form, proteinG: e.target.value })}
          />
          <Input
            required
            type="number"
            placeholder={t("carbsPlaceholder")}
            value={form.carbsG}
            onChange={(e) => setForm({ ...form, carbsG: e.target.value })}
          />
          <Input
            required
            type="number"
            placeholder={t("fatPlaceholder")}
            value={form.fatG}
            onChange={(e) => setForm({ ...form, fatG: e.target.value })}
          />
          <Button type="submit" disabled={creating}>
            {creating ? t("adding") : t("addFood")}
          </Button>
          {createError && (
            <div className="md:col-span-4 lg:col-span-7">
              <ErrorBanner>{createError}</ErrorBanner>
            </div>
          )}
        </form>
      </Reveal>

      <Reveal delay={100} className="mt-6">
        {loading && <Spinner label={t("loading")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {foods && foods.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {foods && foods.length > 0 && (
          <div className="space-y-3">
            {foods.map((food, i) => (
              <Reveal key={food.id} delay={i * 40}>
                <Card hoverable={editingAltsFor !== food.id}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-heading font-semibold">
                        {food.name}{" "}
                        <span className="text-xs font-normal text-secondary/50">({food.servingSizeGrams}g)</span>
                      </p>
                      <p className="text-xs text-secondary/60">
                        {food.calories} kcal · {food.proteinG}g P · {food.carbsG}g C · {food.fatG}g F
                      </p>
                      <p className="mt-1 text-xs text-secondary/50">
                        {t("alternativesLabel", {
                          list: food.alternativesFrom.map((a) => a.alternativeFoodItem.name).join(", ") || tCommon("none"),
                        })}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => startEditAlts(food)}>
                      {editingAltsFor === food.id ? tCommon("close") : t("editAlternatives")}
                    </Button>
                  </div>

                  <div
                    className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
                      editingAltsFor === food.id ? "mt-4 grid-rows-[1fr] border-t border-secondary/10 pt-4" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <div className="flex flex-wrap gap-3">
                        {foods
                          .filter((f) => f.id !== food.id)
                          .map((f) => (
                            <label
                              key={f.id}
                              className="flex cursor-pointer items-center gap-1.5 text-xs text-secondary/80 transition-colors duration-200 hover:text-secondary"
                            >
                              <input
                                type="checkbox"
                                checked={altDraft.has(f.id)}
                                onChange={() => {
                                  const next = new Set(altDraft);
                                  if (next.has(f.id)) next.delete(f.id);
                                  else next.add(f.id);
                                  setAltDraft(next);
                                }}
                                className="accent-accent-gold"
                              />
                              {f.name}
                            </label>
                          ))}
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button size="sm" onClick={() => saveAlts(food.id)} disabled={savingAlts}>
                          {savingAlts ? tCommon("saving") : tCommon("save")}
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditingAltsFor(null)}>
                          {tCommon("cancel")}
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              </Reveal>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  );
}
