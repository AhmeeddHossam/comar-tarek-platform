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

type Exercise = {
  id: string;
  weekNumber: number;
  dayLabel: string;
  name: string;
  sets: number;
  reps: string;
  targetWeightKg: number | null;
  video: { id: string; title: string } | null;
};

type Program = {
  id: string;
  title: string;
  isActive: boolean;
  client: { id: string; name: string | null };
  exercises: Exercise[];
};

function groupByWeekThenDay(exercises: Exercise[]) {
  const weeksMap = new Map<number, Map<string, Exercise[]>>();
  for (const ex of exercises) {
    if (!weeksMap.has(ex.weekNumber)) weeksMap.set(ex.weekNumber, new Map());
    const daysMap = weeksMap.get(ex.weekNumber)!;
    if (!daysMap.has(ex.dayLabel)) daysMap.set(ex.dayLabel, []);
    daysMap.get(ex.dayLabel)!.push(ex);
  }
  return [...weeksMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([weekNumber, daysMap]) => ({
      weekNumber,
      days: [...daysMap.entries()].map(([dayLabel, dayExercises]) => ({ dayLabel, exercises: dayExercises })),
    }));
}

export default function AdminProgramDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("adminPrograms");
  const tCommon = useTranslations("dashboardCommon");
  const { id } = use(params);
  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<Program>(`/api/admin/programs/${id}`)
      .then(setProgram)
      .catch((err) => setError(err instanceof ApiError ? err.message : "Failed to load program."))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Spinner label={t("loadingProgram")} />;
  if (error) return <ErrorBanner>{error}</ErrorBanner>;
  if (!program) return null;

  const weeks = groupByWeekThenDay(program.exercises);

  return (
    <div>
      <Reveal>
        <Link
          href="/admin/programs"
          className="flex w-fit items-center gap-1 text-sm text-secondary/60 transition-colors duration-200 hover:text-accent-gold"
        >
          <DirectionalArrow direction="back" /> {t("backToPrograms")}
        </Link>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-heading text-3xl font-bold">{program.title}</h1>
          <Badge variant={program.isActive ? "green" : "neutral"}>
            {program.isActive ? tCommon("active") : tCommon("inactive")}
          </Badge>
        </div>
        <p className="text-secondary/60">
          {t("clientLabel")}: {program.client.name || program.client.id}
        </p>
      </Reveal>

      <div className="mt-8 space-y-8">
        {weeks.map((week, wi) => (
          <Reveal key={week.weekNumber} delay={wi * 80}>
            <h2 className="font-heading text-lg font-semibold text-accent-gold">
              {t("weekLabel", { number: week.weekNumber })}
            </h2>
            <div className="mt-3 space-y-4">
              {week.days.map((day) => (
                <Card key={day.dayLabel}>
                  <h3 className="font-heading font-semibold">{day.dayLabel}</h3>
                  <div className="mt-3 space-y-2">
                    {day.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-md border border-secondary/10 bg-primary p-3 text-sm transition-colors duration-200 hover:border-secondary/20"
                      >
                        <p className="font-semibold">{ex.name}</p>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs text-secondary/70">
                          <span>{t("setsReps", { sets: ex.sets, reps: ex.reps })}</span>
                          {ex.targetWeightKg !== null && <span>{t("targetWeight", { weight: ex.targetWeightKg })}</span>}
                        </div>
                        {ex.video && (
                          <p className="mt-1 text-xs text-secondary/50">
                            {t("linkedVideo", { title: ex.video.title })}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
