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
type Video = { id: string; title: string };

type ExerciseDraft = { key: string; name: string; sets: string; reps: string; targetWeightKg: string; videoId: string };
type DayDraft = { key: string; dayLabel: string; exercises: ExerciseDraft[] };
type WeekDraft = { key: string; days: DayDraft[] };

function makeEmptyExercise(nextKey: () => string): ExerciseDraft {
  return { key: nextKey(), name: "", sets: "", reps: "", targetWeightKg: "", videoId: "" };
}

function makeEmptyDay(nextKey: () => string): DayDraft {
  return { key: nextKey(), dayLabel: "", exercises: [makeEmptyExercise(nextKey)] };
}

function makeEmptyWeek(nextKey: () => string): WeekDraft {
  return { key: nextKey(), days: [makeEmptyDay(nextKey)] };
}

export default function NewProgramPage() {
  const t = useTranslations("adminPrograms");
  const router = useRouter();
  const keyCounter = useRef(0);
  const nextKey = useCallback(() => String(keyCounter.current++), []);

  const [clients, setClients] = useState<Client[]>([]);
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [clientId, setClientId] = useState("");
  const [title, setTitle] = useState("");
  const [weeks, setWeeks] = useState<WeekDraft[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [usersData, videosData] = await Promise.all([
        apiFetch<Client[]>("/api/admin/users"),
        apiFetch<Video[]>("/api/admin/videos"),
      ]);
      const clientList = usersData.filter((u) => u.role === "client");
      setClients(clientList);
      setVideos(videosData);
      setClientId((c) => c || clientList[0]?.id || "");
      setWeeks((w) => (w.length ? w : [makeEmptyWeek(nextKey)]));
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Failed to load clients/videos.");
    } finally {
      setLoading(false);
    }
  }, [nextKey]);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  function addWeek() {
    setWeeks((w) => [...w, makeEmptyWeek(nextKey)]);
  }
  function removeWeek(weekKey: string) {
    setWeeks((w) => w.filter((week) => week.key !== weekKey));
  }
  function addDay(weekKey: string) {
    setWeeks((w) => w.map((week) => (week.key === weekKey ? { ...week, days: [...week.days, makeEmptyDay(nextKey)] } : week)));
  }
  function removeDay(weekKey: string, dayKey: string) {
    setWeeks((w) =>
      w.map((week) => (week.key === weekKey ? { ...week, days: week.days.filter((d) => d.key !== dayKey) } : week))
    );
  }
  function updateDayLabel(weekKey: string, dayKey: string, dayLabel: string) {
    setWeeks((w) =>
      w.map((week) =>
        week.key === weekKey
          ? { ...week, days: week.days.map((d) => (d.key === dayKey ? { ...d, dayLabel } : d)) }
          : week
      )
    );
  }
  function addExercise(weekKey: string, dayKey: string) {
    setWeeks((w) =>
      w.map((week) =>
        week.key === weekKey
          ? {
              ...week,
              days: week.days.map((d) =>
                d.key === dayKey ? { ...d, exercises: [...d.exercises, makeEmptyExercise(nextKey)] } : d
              ),
            }
          : week
      )
    );
  }
  function removeExercise(weekKey: string, dayKey: string, exerciseKey: string) {
    setWeeks((w) =>
      w.map((week) =>
        week.key === weekKey
          ? {
              ...week,
              days: week.days.map((d) =>
                d.key === dayKey ? { ...d, exercises: d.exercises.filter((e) => e.key !== exerciseKey) } : d
              ),
            }
          : week
      )
    );
  }
  function updateExercise(
    weekKey: string,
    dayKey: string,
    exerciseKey: string,
    field: keyof ExerciseDraft,
    value: string
  ) {
    setWeeks((w) =>
      w.map((week) =>
        week.key === weekKey
          ? {
              ...week,
              days: week.days.map((d) =>
                d.key === dayKey
                  ? { ...d, exercises: d.exercises.map((e) => (e.key === exerciseKey ? { ...e, [field]: value } : e)) }
                  : d
              ),
            }
          : week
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

    const flatExercises: {
      weekNumber: number;
      dayLabel: string;
      name: string;
      videoId?: string;
      sets: number;
      reps: string;
      targetWeightKg?: number;
      order: number;
    }[] = [];

    weeks.forEach((week, weekIndex) => {
      let order = 0;
      week.days
        .filter((d) => d.dayLabel.trim())
        .forEach((day) => {
          day.exercises
            .filter((ex) => ex.name.trim() && ex.sets && ex.reps.trim())
            .forEach((ex) => {
              flatExercises.push({
                weekNumber: weekIndex + 1,
                dayLabel: day.dayLabel.trim(),
                name: ex.name.trim(),
                videoId: ex.videoId || undefined,
                sets: Number(ex.sets),
                reps: ex.reps.trim(),
                targetWeightKg: ex.targetWeightKg ? Number(ex.targetWeightKg) : undefined,
                order: order++,
              });
            });
        });
    });

    if (flatExercises.length === 0) {
      setSubmitError(t("addExerciseError"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<{ id: string }>("/api/admin/programs", {
        method: "POST",
        body: JSON.stringify({ clientId, title: title.trim(), exercises: flatExercises }),
      });
      router.push(`/admin/programs/${created.id}`);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Failed to create program.");
      setSubmitting(false);
    }
  }

  if (loading) return <Spinner label={t("loading")} />;
  if (loadError) return <ErrorBanner>{loadError}</ErrorBanner>;

  return (
    <div>
      <Reveal>
        <Link
          href="/admin/programs"
          className="flex w-fit items-center gap-1 text-sm text-secondary/60 transition-colors duration-200 hover:text-accent-gold"
        >
          <DirectionalArrow direction="back" /> {t("backToPrograms")}
        </Link>

        <h1 className="mt-2 font-heading text-3xl font-bold">{t("newProgramHeading")}</h1>
        <p className="mt-1 text-xs text-secondary/50">{t("videoAssignmentNote")}</p>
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
              <label className="mb-1 block text-sm text-secondary/70">{t("programTitleLabel")}</label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("programTitlePlaceholder")} />
            </div>
          </div>
        </Reveal>

        <div className="space-y-6">
          {weeks.map((week, weekIndex) => (
            <Reveal key={week.key} delay={160 + weekIndex * 60}>
              <div className="rounded-lg border border-accent-gold/30 bg-accent-gold/5 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-heading text-lg font-bold text-accent-gold">
                    {t("weekLabel", { number: weekIndex + 1 })}
                  </h2>
                  {weeks.length > 1 && (
                    <Button type="button" size="sm" variant="danger" onClick={() => removeWeek(week.key)}>
                      {t("removeWeek")}
                    </Button>
                  )}
                </div>

                <div className="mt-3 space-y-4">
                  {week.days.map((day) => (
                    <Card key={day.key}>
                      <div className="flex items-center gap-3">
                        <Input
                          value={day.dayLabel}
                          onChange={(e) => updateDayLabel(week.key, day.key, e.target.value)}
                          placeholder={t("dayLabelPlaceholder")}
                          className="flex-1 font-semibold"
                        />
                        {week.days.length > 1 && (
                          <Button type="button" size="sm" variant="danger" onClick={() => removeDay(week.key, day.key)}>
                            {t("removeDay")}
                          </Button>
                        )}
                      </div>

                      <div className="mt-4 divide-y divide-secondary/10">
                        {day.exercises.map((ex) => (
                          <div key={ex.key} className="space-y-2 py-3 first:pt-0 last:pb-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Input
                                value={ex.name}
                                onChange={(e) => updateExercise(week.key, day.key, ex.key, "name", e.target.value)}
                                placeholder={t("exerciseNamePlaceholder")}
                                className="min-w-[10rem]! flex-1"
                              />
                              <Input
                                type="number"
                                value={ex.sets}
                                onChange={(e) => updateExercise(week.key, day.key, ex.key, "sets", e.target.value)}
                                placeholder={t("setsPlaceholder")}
                                className="w-20!"
                              />
                              <Input
                                value={ex.reps}
                                onChange={(e) => updateExercise(week.key, day.key, ex.key, "reps", e.target.value)}
                                placeholder={t("repsPlaceholder")}
                                className="w-28!"
                              />
                              <Input
                                type="number"
                                value={ex.targetWeightKg}
                                onChange={(e) => updateExercise(week.key, day.key, ex.key, "targetWeightKg", e.target.value)}
                                placeholder={t("targetWeightPlaceholder")}
                                className="w-28!"
                              />
                              {day.exercises.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => removeExercise(week.key, day.key, ex.key)}
                                  aria-label={t("removeExercise")}
                                  className="rounded-md border border-secondary/20 px-2 py-2 text-xs text-secondary/60 transition-colors duration-200 hover:border-accent-red hover:text-accent-red"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                            <Select
                              value={ex.videoId}
                              onChange={(e) => updateExercise(week.key, day.key, ex.key, "videoId", e.target.value)}
                              className="w-full"
                            >
                              <option value="">{t("noVideo")}</option>
                              {videos.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.title}
                                </option>
                              ))}
                            </Select>
                          </div>
                        ))}
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => addExercise(week.key, day.key)}
                        className="mt-3"
                      >
                        {t("addExercise")}
                      </Button>
                    </Card>
                  ))}
                </div>

                <Button type="button" size="sm" variant="outline" onClick={() => addDay(week.key)} className="mt-4">
                  {t("addDay")}
                </Button>
              </div>
            </Reveal>
          ))}
        </div>

        <Button type="button" variant="outline" onClick={addWeek}>
          {t("addWeek")}
        </Button>

        {submitError && <ErrorBanner>{submitError}</ErrorBanner>}

        <div>
          <Button type="submit" disabled={submitting}>
            {submitting ? t("creating") : t("createProgram")}
          </Button>
        </div>
      </form>
    </div>
  );
}
