"use client";

import { useEffect, useState, use } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { createClient } from "@/lib/supabase/client";
import Card from "@/components/ui/Card";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";
import DirectionalArrow from "@/components/ui/DirectionalArrow";
import ProgressTrendChart from "@/components/progress/ProgressTrendChart";

type Measurements = { waistCm?: number; chestCm?: number; armsCm?: number; thighsCm?: number; hipsCm?: number };
type ProgressLog = {
  id: string;
  loggedAt: string;
  weightKg: number | null;
  measurements: Measurements | null;
  photoUrl: string | null;
  note: string | null;
};
type Client = { id: string; name: string | null; email: string | null };

export default function AdminUserProgressPage({ params }: { params: Promise<{ id: string }> }) {
  const t = useTranslations("adminProgress");
  const { id } = use(params);

  const [client, setClient] = useState<Client | null>(null);
  const [logs, setLogs] = useState<ProgressLog[] | null>(null);
  const [signedPhotoUrls, setSignedPhotoUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const [clientData, logsData] = await Promise.all([
          apiFetch<Client>(`/api/admin/users/${id}`),
          apiFetch<ProgressLog[]>(`/api/admin/users/${id}/progress`),
        ]);
        setClient(clientData);
        setLogs(logsData);

        const supabase = createClient();
        const withPhoto = logsData.filter((l) => l.photoUrl);
        const entries = await Promise.all(
          withPhoto.map(async (l) => {
            const { data: signed } = await supabase.storage.from("progress-photos").createSignedUrl(l.photoUrl!, 3600);
            return [l.id, signed?.signedUrl || null] as const;
          })
        );
        setSignedPhotoUrls(
          Object.fromEntries(entries.filter((e): e is [string, string] => Boolean(e[1])))
        );
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Failed to load progress.");
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <Spinner label={t("loading")} />;
  if (error) return <ErrorBanner>{error}</ErrorBanner>;
  if (!client || !logs) return null;

  return (
    <div>
      <Reveal>
        <Link
          href="/admin/users"
          className="flex w-fit items-center gap-1 text-sm text-secondary/60 transition-colors duration-200 hover:text-accent-gold"
        >
          <DirectionalArrow direction="back" /> {t("backToUsers")}
        </Link>
        <h1 className="mt-2 font-heading text-3xl font-bold">{client.name || client.email || client.id}</h1>
      </Reveal>

      <div className="mt-8">
        {logs.length >= 2 && (
          <Reveal>
            <ProgressTrendChart logs={logs.filter((l) => l.weightKg !== null) as { loggedAt: string; weightKg: number }[]} />
          </Reveal>
        )}
      </div>

      <div className="mt-8 space-y-3">
        {logs.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {logs.map((log, i) => (
          <Reveal key={log.id} delay={i * 60}>
            <Card className="flex flex-wrap items-center gap-3">
              {signedPhotoUrls[log.id] && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={signedPhotoUrls[log.id]} alt="" className="h-14 w-14 rounded-md object-cover" />
              )}
              <div>
                <p className="font-semibold">{new Date(log.loggedAt).toLocaleDateString()}</p>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-secondary/70">
                  {log.weightKg !== null && <span>{log.weightKg} kg</span>}
                  {log.measurements &&
                    Object.entries(log.measurements).map(([k, v]) => (
                      <span key={k}>
                        {k.replace("Cm", "")}: {v}cm
                      </span>
                    ))}
                </div>
                {log.note && <p className="mt-1 text-xs text-secondary/50">{log.note}</p>}
              </div>
            </Card>
          </Reveal>
        ))}
      </div>
    </div>
  );
}
