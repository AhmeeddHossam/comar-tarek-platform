"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { createClient } from "@/lib/supabase/client";
import { useMe } from "@/lib/useMe";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";
import Eyebrow from "@/components/ui/Eyebrow";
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

function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}

export default function ProgressPage() {
  const t = useTranslations("clientProgress");
  const { me } = useMe();

  const [logs, setLogs] = useState<ProgressLog[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [signedPhotoUrls, setSignedPhotoUrls] = useState<Record<string, string>>({});

  const [loggedAt, setLoggedAt] = useState(todayInputValue());
  const [weightKg, setWeightKg] = useState("");
  const [note, setNote] = useState("");
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const [measurements, setMeasurements] = useState<Record<string, string>>({});
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<ProgressLog[]>("/api/client/progress");
      setLogs(data);

      const supabase = createClient();
      const withPhoto = data.filter((l) => l.photoUrl);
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
      setError(err instanceof ApiError ? err.message : "Failed to load your progress log.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  function handleSelectPhoto(file: File | null) {
    setPhotoError(null);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreview(null);
      return;
    }
    if (!file.type.startsWith("image/")) {
      setPhotoError(t("chooseImageFile"));
      return;
    }
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);

    if (!me) return;

    setSubmitting(true);
    try {
      let photoPath: string | null = null;
      if (photoFile) {
        const supabase = createClient();
        const ext = photoFile.type === "image/png" ? "png" : photoFile.type === "image/webp" ? "webp" : "jpg";
        photoPath = `${me.id}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("progress-photos")
          .upload(photoPath, photoFile, { contentType: photoFile.type });
        if (uploadError) throw uploadError;
      }

      const measurementsPayload: Measurements = {};
      for (const [key, value] of Object.entries(measurements)) {
        if (value) measurementsPayload[key as keyof Measurements] = Number(value);
      }

      await apiFetch("/api/client/progress", {
        method: "POST",
        body: JSON.stringify({
          loggedAt: new Date(loggedAt).toISOString(),
          weightKg: weightKg ? Number(weightKg) : undefined,
          measurements: Object.keys(measurementsPayload).length ? measurementsPayload : undefined,
          photoUrl: photoPath || undefined,
          note: note || undefined,
        }),
      });

      setLoggedAt(todayInputValue());
      setWeightKg("");
      setNote("");
      setMeasurements({});
      setMeasurementsOpen(false);
      setPhotoFile(null);
      setPhotoPreview(null);
      await load();
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : "Failed to save your progress log.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await apiFetch(`/api/client/progress/${id}`, { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to delete log entry.");
    }
  }

  const measurementFields: { key: keyof Measurements; label: string }[] = [
    { key: "waistCm", label: t("waistLabel") },
    { key: "chestCm", label: t("chestLabel") },
    { key: "armsCm", label: t("armsLabel") },
    { key: "thighsCm", label: t("thighsLabel") },
    { key: "hipsCm", label: t("hipsLabel") },
  ];

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>
      </Reveal>

      <Reveal delay={80} className="mt-6">
        <Card>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm text-secondary/70">{t("dateLabel")}</label>
                <Input type="date" value={loggedAt} onChange={(e) => setLoggedAt(e.target.value)} dir="ltr" />
              </div>
              <div>
                <label className="mb-1 block text-sm text-secondary/70">{t("weightLabel")}</label>
                <Input
                  type="number"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  placeholder={t("weightPlaceholder")}
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm text-secondary/70">{t("photoLabel")}</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleSelectPhoto(e.target.files?.[0] || null)}
                className="block text-sm text-secondary/70 file:me-3 file:rounded-md file:border file:border-secondary/20 file:bg-secondary/5 file:px-3 file:py-1.5 file:text-sm file:text-secondary"
              />
              {photoPreview && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoPreview} alt="" className="mt-2 h-20 w-20 rounded-md object-cover" />
              )}
              {photoError && <p className="mt-1 text-xs text-accent-red">{photoError}</p>}
            </div>

            <Button
              type="button"
              size="sm"
              variant={measurementsOpen ? "ghost" : "outline"}
              onClick={() => setMeasurementsOpen((v) => !v)}
            >
              {t("addMeasurements")}
            </Button>

            <div
              className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
                measurementsOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
              }`}
            >
              <div className="overflow-hidden">
                <div className="grid gap-3 pt-1 sm:grid-cols-5">
                  {measurementFields.map((f) => (
                    <Input
                      key={f.key}
                      type="number"
                      value={measurements[f.key] ?? ""}
                      onChange={(e) => setMeasurements((m) => ({ ...m, [f.key]: e.target.value }))}
                      placeholder={f.label}
                      dir="ltr"
                    />
                  ))}
                </div>
              </div>
            </div>

            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("notePlaceholder")} />

            {submitError && <ErrorBanner>{submitError}</ErrorBanner>}

            <Button type="submit" disabled={submitting || !me}>
              {submitting ? t("saving") : t("saveLog")}
            </Button>
          </form>
        </Card>
      </Reveal>

      <div className="mt-8">
        {loading && <Spinner label={t("loadingProgress")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {logs && logs.length >= 2 && (
          <Reveal delay={100}>
            <ProgressTrendChart logs={logs.filter((l) => l.weightKg !== null) as { loggedAt: string; weightKg: number }[]} />
          </Reveal>
        )}
      </div>

      <div className="mt-8">
        <Reveal>
          <Eyebrow>{t("historyHeading")}</Eyebrow>
        </Reveal>

        <div className="mt-4">
          {logs && logs.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

          {logs && logs.length > 0 && (
            <div className="space-y-3">
              {logs.map((log, i) => (
                <Reveal key={log.id} delay={i * 60}>
                  <Card className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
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
                    </div>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(log.id)}>
                      {t("delete")}
                    </Button>
                  </Card>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
