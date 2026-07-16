"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { useMe } from "@/lib/useMe";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";
import Eyebrow from "@/components/ui/Eyebrow";

type FoodItem = {
  id: string;
  name: string;
  servingSizeGrams: number;
  calories: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
};

type Macros = { calories: number; proteinG: number; carbsG: number; fatG: number };

type PlanItem = {
  id: string;
  grams: number;
  food: FoodItem;
  macros: Macros;
  wasSwapped: boolean;
  originalFood: FoodItem;
  approvedAlternatives: FoodItem[];
};

type Meal = { id: string; name: string; order: number; items: PlanItem[] };

type Plan = { id: string; title: string; meals: Meal[] };

type Video = {
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: "processing" | "ready" | "errored";
  thumbnailUrl: string | null;
};

type WorkoutExercise = {
  id: string;
  name: string;
  sets: number;
  reps: string;
  targetWeightKg: number | null;
  video: { id: string; title: string } | null;
};

type WorkoutDay = { dayLabel: string; lastLoggedAt: string | null; exercises: WorkoutExercise[] };
type WorkoutWeek = { weekNumber: number; days: WorkoutDay[] };
type WorkoutProgram = { id: string; title: string; weeks: WorkoutWeek[] };

function MacroPill({ label, value }: { label: string; value: number | string }) {
  return (
    <span className="rounded-full bg-secondary/10 px-2.5 py-1 text-xs text-secondary/70">
      <span className="font-semibold text-secondary">{value}</span> {label}
    </span>
  );
}

function NutritionSection() {
  const t = useTranslations("clientMyPlan");
  const tHub = useTranslations("myPlanHub");
  const tCommon = useTranslations("dashboardCommon");
  const [plan, setPlan] = useState<Plan | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openSwapFor, setOpenSwapFor] = useState<string | null>(null);
  const [swapError, setSwapError] = useState<{ itemId: string; message: string } | null>(null);
  const [swapping, setSwapping] = useState<string | null>(null);

  const loadPlan = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Plan>("/api/client/nutrition/my-plan");
      setPlan(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setPlan(null);
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load your plan.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See VideosSection below for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPlan();
  }, [loadPlan]);

  async function handleSwap(itemId: string, newFoodItemId: string) {
    setSwapping(itemId);
    setSwapError(null);
    try {
      await apiFetch(`/api/client/nutrition/my-plan/items/${itemId}/swap`, {
        method: "POST",
        body: JSON.stringify({ newFoodItemId }),
      });
      setOpenSwapFor(null);
      await loadPlan();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Swap failed.";
      setSwapError({ itemId, message });
    } finally {
      setSwapping(null);
    }
  }

  return (
    <div>
      <Reveal>
        <Eyebrow>{tHub("nutritionEyebrow")}</Eyebrow>
        {plan && <h2 className="mt-1 font-heading text-2xl font-bold">{plan.title}</h2>}
      </Reveal>

      <div className="mt-4">
        {loading && <Spinner label={t("loadingPlan")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {!loading && !error && !plan && <EmptyState>{t("noPlan")}</EmptyState>}

        {plan && (
          <div className="space-y-6">
            {plan.meals.map((meal, mealIndex) => (
              <Reveal key={meal.id} delay={mealIndex * 100}>
                <Card>
                  <h3 className="font-heading text-lg font-semibold text-accent-gold">{meal.name}</h3>

                  <div className="mt-4 space-y-4">
                    {meal.items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-md border border-secondary/10 bg-primary p-4 transition-colors duration-300 hover:border-secondary/20"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-4">
                          <div>
                            <p className="font-heading font-semibold">
                              {item.food.name}{" "}
                              <span className="text-sm font-normal text-secondary/50">({item.grams}g)</span>
                            </p>
                            {item.wasSwapped && (
                              <p className="mt-1 text-xs text-secondary/50">
                                {t("swappedFrom", { name: item.originalFood.name })}
                              </p>
                            )}
                            <div className="mt-2 flex flex-wrap gap-2">
                              <MacroPill label={t("kcal")} value={item.macros.calories} />
                              <MacroPill label={t("protein")} value={`${item.macros.proteinG}g`} />
                              <MacroPill label={t("carbs")} value={`${item.macros.carbsG}g`} />
                              <MacroPill label={t("fat")} value={`${item.macros.fatG}g`} />
                            </div>
                          </div>

                          {item.approvedAlternatives.length > 0 && (
                            <Button
                              size="sm"
                              variant={openSwapFor === item.id ? "ghost" : "outline"}
                              onClick={() => setOpenSwapFor(openSwapFor === item.id ? null : item.id)}
                            >
                              {openSwapFor === item.id ? tCommon("cancel") : t("swap")}
                            </Button>
                          )}
                        </div>

                        <div
                          className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
                            openSwapFor === item.id ? "mt-4 grid-rows-[1fr] border-t border-secondary/10 pt-4" : "grid-rows-[0fr]"
                          }`}
                        >
                          <div className="overflow-hidden">
                            <p className="mb-2 text-xs text-secondary/60">{t("swapPrompt")}</p>
                            <div className="flex flex-wrap gap-2">
                              {item.approvedAlternatives.map((alt) => (
                                <button
                                  key={alt.id}
                                  type="button"
                                  disabled={swapping === item.id}
                                  onClick={() => handleSwap(item.id, alt.id)}
                                  className="rounded-md border border-secondary/20 px-3 py-1.5 text-xs text-secondary transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-gold hover:text-accent-gold hover:shadow-md hover:shadow-accent-gold/10 disabled:pointer-events-none disabled:opacity-50"
                                >
                                  {alt.name}
                                </button>
                              ))}
                            </div>
                            {swapError?.itemId === item.id && (
                              <p className="mt-2 text-xs text-accent-red">{swapError.message}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function VideosSection() {
  const t = useTranslations("clientVideos");
  const tHub = useTranslations("myPlanHub");
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playError, setPlayError] = useState<{ id: string; message: string } | null>(null);
  const [playingUrl, setPlayingUrl] = useState<{ id: string; url: string } | null>(null);
  const [loadingPlayId, setLoadingPlayId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<Video[]>("/api/client/videos");
      setVideos(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load videos.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Standard fetch-on-mount pattern: `load` synchronously resets
    // loading/error state before its first `await`, which the newer
    // react-hooks/set-state-in-effect rule flags — there's no better
    // alternative for a plain REST fetch without pulling in a data-fetching
    // library, so this is an intentional, understood suppression.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handlePlay(id: string) {
    setLoadingPlayId(id);
    setPlayError(null);
    setPlayingUrl(null);
    try {
      const data = await apiFetch<{ url: string }>(`/api/client/videos/${id}/play`);
      setPlayingUrl({ id, url: data.url });
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not load video.";
      setPlayError({ id, message });
    } finally {
      setLoadingPlayId(null);
    }
  }

  return (
    <div>
      <Reveal>
        <Eyebrow>{tHub("videosEyebrow")}</Eyebrow>
        <h2 className="mt-1 font-heading text-2xl font-bold">{t("heading")}</h2>
      </Reveal>

      <div className="mt-4">
        {loading && <Spinner label={t("loading")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {!loading && !error && (!videos || videos.length === 0) && <EmptyState>{t("empty")}</EmptyState>}

        {videos && videos.length > 0 && (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {videos.map((video, i) => (
              <Reveal key={video.id} delay={i * 80}>
                <Card hoverable className="p-5">
                  <div className="group relative mb-3 flex h-32 items-center justify-center overflow-hidden rounded-md bg-primary text-secondary/30">
                    {video.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={video.thumbnailUrl} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : (
                      <span className="text-xs">{t("noThumbnail")}</span>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-primary/0 transition-colors duration-300 group-hover:bg-primary/30">
                      <span className="flex h-10 w-10 scale-90 items-center justify-center rounded-full bg-accent-gold/90 text-primary opacity-0 shadow-lg transition-all duration-300 group-hover:scale-100 group-hover:opacity-100">
                        ▶
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="font-heading font-semibold">{video.title}</p>
                  </div>
                  {video.category && <Badge variant="neutral">{video.category}</Badge>}

                  <Button size="sm" variant="outline" onClick={() => handlePlay(video.id)} disabled={loadingPlayId === video.id} className="mt-3 w-full">
                    {loadingPlayId === video.id ? t("loadingPlay") : t("play")}
                  </Button>

                  {playError?.id === video.id && <p className="mt-2 text-xs text-accent-red">{playError.message}</p>}
                  {playingUrl?.id === video.id && (
                    <p className="mt-2 break-all text-xs text-secondary/50">{t("signedUrl", { url: playingUrl.url })}</p>
                  )}
                </Card>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type LogDraft = { setsCompleted: string; repsCompleted: string; weightKg: string };

function WorkoutSection() {
  const t = useTranslations("clientWorkout");
  const tHub = useTranslations("myPlanHub");
  const [program, setProgram] = useState<WorkoutProgram | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedWeek, setSelectedWeek] = useState<number | null>(null);

  const [playError, setPlayError] = useState<{ id: string; message: string } | null>(null);
  const [loadingPlayId, setLoadingPlayId] = useState<string | null>(null);

  const [openLogFor, setOpenLogFor] = useState<string | null>(null); // `${weekNumber}::${dayLabel}`
  const [logDrafts, setLogDrafts] = useState<Record<string, LogDraft>>({});
  const [logSubmitting, setLogSubmitting] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);
  const [justLoggedKey, setJustLoggedKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<WorkoutProgram>("/api/client/workout/my-program");
      setProgram(data);
      setSelectedWeek((w) => w ?? data.weeks[0]?.weekNumber ?? null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setProgram(null);
      } else if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Failed to load your workout program.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See VideosSection above for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handlePlay(id: string) {
    setLoadingPlayId(id);
    setPlayError(null);
    try {
      await apiFetch<{ url: string }>(`/api/client/videos/${id}/play`);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : "Could not load video.";
      setPlayError({ id, message });
    } finally {
      setLoadingPlayId(null);
    }
  }

  function openLog(dayKey: string, day: WorkoutDay) {
    if (openLogFor === dayKey) {
      setOpenLogFor(null);
      return;
    }
    setLogError(null);
    setLogDrafts(
      Object.fromEntries(
        day.exercises.map((ex) => [
          ex.id,
          { setsCompleted: String(ex.sets), repsCompleted: ex.reps, weightKg: ex.targetWeightKg ? String(ex.targetWeightKg) : "" },
        ])
      )
    );
    setOpenLogFor(dayKey);
  }

  async function submitLog(weekNumber: number, day: WorkoutDay) {
    setLogSubmitting(true);
    setLogError(null);
    try {
      await apiFetch("/api/client/workout/my-program/log", {
        method: "POST",
        body: JSON.stringify({
          weekNumber,
          dayLabel: day.dayLabel,
          completedData: day.exercises.map((ex) => ({
            exerciseId: ex.id,
            setsCompleted: Number(logDrafts[ex.id]?.setsCompleted) || 0,
            repsCompleted: logDrafts[ex.id]?.repsCompleted || "",
            weightKg: logDrafts[ex.id]?.weightKg ? Number(logDrafts[ex.id].weightKg) : null,
          })),
        }),
      });
      const dayKey = `${weekNumber}::${day.dayLabel}`;
      setOpenLogFor(null);
      setJustLoggedKey(dayKey);
      await load();
      setTimeout(() => setJustLoggedKey(null), 2200);
    } catch (err) {
      setLogError(err instanceof ApiError ? err.message : "Failed to save log.");
    } finally {
      setLogSubmitting(false);
    }
  }

  const week = program?.weeks.find((w) => w.weekNumber === selectedWeek) || null;

  return (
    <div>
      <Reveal>
        <Eyebrow>{tHub("workoutEyebrow")}</Eyebrow>
        {program && <h2 className="mt-1 font-heading text-2xl font-bold">{program.title}</h2>}
      </Reveal>

      <div className="mt-4">
        {loading && <Spinner label={t("loadingProgram")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}
        {!loading && !error && !program && <EmptyState>{t("noProgram")}</EmptyState>}

        {program && program.weeks.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {program.weeks.map((w) => (
              <button
                key={w.weekNumber}
                type="button"
                onClick={() => setSelectedWeek(w.weekNumber)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-200 ${
                  selectedWeek === w.weekNumber
                    ? "border-accent-gold bg-accent-gold/10 text-accent-gold"
                    : "border-secondary/20 text-secondary/70 hover:border-accent-gold/40 hover:text-accent-gold"
                }`}
              >
                {t("weekLabel", { number: w.weekNumber })}
              </button>
            ))}
          </div>
        )}

        {week && (
          <div className="mt-4 space-y-4">
            {week.days.map((day) => {
              const dayKey = `${week.weekNumber}::${day.dayLabel}`;
              const isOpen = openLogFor === dayKey;
              return (
                <Card key={dayKey}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-heading text-lg font-semibold text-accent-gold">{day.dayLabel}</h3>
                    <span className="text-xs text-secondary/50">
                      {justLoggedKey === dayKey
                        ? t("logged")
                        : day.lastLoggedAt
                          ? t("lastLogged", { date: new Date(day.lastLoggedAt).toLocaleDateString() })
                          : t("neverLogged")}
                    </span>
                  </div>

                  <div className="mt-3 space-y-2">
                    {day.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-md border border-secondary/10 bg-primary p-3 text-sm transition-colors duration-200 hover:border-secondary/20"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold">{ex.name}</p>
                            <div className="mt-1 flex flex-wrap gap-3 text-xs text-secondary/70">
                              <span>{t("setsReps", { sets: ex.sets, reps: ex.reps })}</span>
                              {ex.targetWeightKg !== null && <span>{t("targetWeight", { weight: ex.targetWeightKg })}</span>}
                            </div>
                          </div>
                          {ex.video && (
                            <Button size="sm" variant="outline" onClick={() => handlePlay(ex.video!.id)} disabled={loadingPlayId === ex.video.id}>
                              {loadingPlayId === ex.video.id ? t("loadingPlay") : t("watchForm")}
                            </Button>
                          )}
                        </div>
                        {playError && ex.video && playError.id === ex.video.id && (
                          <p className="mt-2 text-xs text-accent-red">{playError.message}</p>
                        )}
                      </div>
                    ))}
                  </div>

                  <Button size="sm" variant={isOpen ? "ghost" : "outline"} onClick={() => openLog(dayKey, day)} className="mt-3">
                    {isOpen ? t("cancelLog") : t("logWorkout")}
                  </Button>

                  <div
                    className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
                      isOpen ? "mt-4 grid-rows-[1fr] border-t border-secondary/10 pt-4" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="mb-2 text-xs text-secondary/60">{t("logHeading")}</p>
                      <div className="space-y-4">
                        {day.exercises.map((ex) => (
                          <div key={ex.id}>
                            <p className="text-sm font-medium">{ex.name}</p>
                            <div className="mt-1.5 grid grid-cols-3 gap-2">
                              <label className="block">
                                <span className="mb-1 block text-[0.6875rem] text-secondary/50">{t("setsCompletedLabel")}</span>
                                <input
                                  type="number"
                                  value={logDrafts[ex.id]?.setsCompleted ?? ""}
                                  onChange={(e) => setLogDrafts((d) => ({ ...d, [ex.id]: { ...d[ex.id], setsCompleted: e.target.value } }))}
                                  className="w-full rounded-md border border-secondary/20 bg-primary px-2 py-1.5 text-sm"
                                />
                              </label>
                              <label className="block">
                                <span className="mb-1 block text-[0.6875rem] text-secondary/50">{t("repsCompletedLabel")}</span>
                                <input
                                  value={logDrafts[ex.id]?.repsCompleted ?? ""}
                                  onChange={(e) => setLogDrafts((d) => ({ ...d, [ex.id]: { ...d[ex.id], repsCompleted: e.target.value } }))}
                                  className="w-full rounded-md border border-secondary/20 bg-primary px-2 py-1.5 text-sm"
                                />
                              </label>
                              <label className="block">
                                <span className="mb-1 block text-[0.6875rem] text-secondary/50">{t("weightCompletedLabel")}</span>
                                <input
                                  type="number"
                                  value={logDrafts[ex.id]?.weightKg ?? ""}
                                  onChange={(e) => setLogDrafts((d) => ({ ...d, [ex.id]: { ...d[ex.id], weightKg: e.target.value } }))}
                                  className="w-full rounded-md border border-secondary/20 bg-primary px-2 py-1.5 text-sm"
                                />
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                      {logError && <p className="mt-2 text-xs text-accent-red">{logError}</p>}
                      <Button size="sm" onClick={() => submitLog(week.weekNumber, day)} disabled={logSubmitting} className="mt-3">
                        {logSubmitting ? t("saving") : t("saveLog")}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function MyPlanPage() {
  const t = useTranslations("myPlanHub");
  const { me } = useMe();
  const hasNutrition = Boolean(me?.tier?.featureFlags?.nutrition);
  const hasWorkoutProgram = Boolean(me?.tier?.featureFlags?.workoutProgram);

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>
      </Reveal>

      {hasNutrition && (
        <div className="mt-8">
          <NutritionSection />
        </div>
      )}

      <div className="mt-12">
        <VideosSection />
      </div>

      {hasWorkoutProgram && (
        <div className="mt-12">
          <WorkoutSection />
        </div>
      )}
    </div>
  );
}
