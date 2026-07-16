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

type ProgramSummary = {
  id: string;
  title: string;
  isActive: boolean;
  client: { id: string; name: string | null };
  exercises: { id: string; weekNumber: number }[];
};

export default function AdminProgramsPage() {
  const t = useTranslations("adminPrograms");
  const tCommon = useTranslations("dashboardCommon");
  const [programs, setPrograms] = useState<ProgramSummary[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setPrograms(await apiFetch<ProgramSummary[]>("/api/admin/programs"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load workout programs.");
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
        <Button href="/admin/programs/new">{t("newProgram")}</Button>
      </Reveal>

      <Reveal delay={100} className="mt-6">
        {loading && <Spinner label={t("loading")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {programs && programs.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {programs && programs.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-secondary/10">
            <table className="w-full text-start text-sm">
              <thead className="bg-secondary/5 text-secondary/60">
                <tr>
                  <th className="px-4 py-3">{t("colClient")}</th>
                  <th className="px-4 py-3">{t("colTitle")}</th>
                  <th className="px-4 py-3">{t("colWeeks")}</th>
                  <th className="px-4 py-3">{t("colActive")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {programs.map((program) => {
                  const weekCount = new Set(program.exercises.map((ex) => ex.weekNumber)).size;
                  return (
                    <tr key={program.id} className="border-t border-secondary/10 transition-colors duration-200 hover:bg-secondary/5">
                      <td className="px-4 py-3">{program.client.name || program.client.id}</td>
                      <td className="px-4 py-3">{program.title}</td>
                      <td className="px-4 py-3">{weekCount}</td>
                      <td className="px-4 py-3">
                        <Badge variant={program.isActive ? "green" : "neutral"}>
                          {program.isActive ? tCommon("active") : tCommon("inactive")}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Link
                          href={`/admin/programs/${program.id}`}
                          className="font-semibold text-accent-gold transition-colors duration-200 hover:brightness-110 hover:underline"
                        >
                          {t("view")}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
