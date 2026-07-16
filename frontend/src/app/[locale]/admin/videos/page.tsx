"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";

type Tier = { id: string; key: string; name: string };
type Profile = { id: string; role: string; name: string | null };

type Video = {
  id: string;
  title: string;
  category: string | null;
  status: "processing" | "ready" | "errored";
  visibility: "tier" | "client";
  tierAssignments: { tier: Tier }[];
  clientAssignments: { clientId: string }[];
};

const statusVariant = { ready: "green", processing: "gold", errored: "red" } as const;

export default function AdminVideosPage() {
  const t = useTranslations("adminVideos");
  const [videos, setVideos] = useState<Video[] | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [clients, setClients] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState({ title: "", description: "", category: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [assignTarget, setAssignTarget] = useState<Record<string, { mode: "tier" | "client"; value: string }>>({});
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<{ id: string; message: string } | null>(null);

  const statusLabel = { ready: t("statusReady"), processing: t("statusProcessing"), errored: t("statusErrored") };

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [videosData, tiersData, usersData] = await Promise.all([
        apiFetch<Video[]>("/api/admin/videos"),
        apiFetch<Tier[]>("/api/admin/tiers"),
        apiFetch<Profile[]>("/api/admin/users"),
      ]);
      setVideos(videosData);
      setTiers(tiersData);
      setClients(usersData.filter((u) => u.role === "client"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load videos.");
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
      await apiFetch("/api/admin/videos/direct-upload-url", {
        method: "POST",
        body: JSON.stringify(createForm),
      });
      setCreateForm({ title: "", description: "", category: "" });
      await load();
    } catch (err) {
      // Expected to fail with CLOUDFLARE_STREAM_ERROR until real Cloudflare
      // credentials are configured — surfaced cleanly rather than crashing.
      setCreateError(err instanceof ApiError ? err.message : "Failed to create video.");
    } finally {
      setCreating(false);
    }
  }

  async function handleAssign(videoId: string) {
    const target = assignTarget[videoId];
    if (!target?.value) return;
    setAssigningId(videoId);
    setAssignError(null);
    try {
      await apiFetch(`/api/admin/videos/${videoId}/assign`, {
        method: "PATCH",
        body: JSON.stringify(
          target.mode === "tier" ? { tierIds: [target.value], clientIds: [] } : { tierIds: [], clientIds: [target.value] }
        ),
      });
      await load();
    } catch (err) {
      setAssignError({ id: videoId, message: err instanceof ApiError ? err.message : "Assign failed." });
    } finally {
      setAssigningId(null);
    }
  }

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>

        <form
          onSubmit={handleCreate}
          className="mt-6 grid gap-4 rounded-lg border border-secondary/10 bg-secondary/5 p-6 transition-colors duration-300 md:grid-cols-4"
        >
          <Input
            required
            placeholder={t("titlePlaceholder")}
            value={createForm.title}
            onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
          />
          <Input
            placeholder={t("categoryPlaceholder")}
            value={createForm.category}
            onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })}
          />
          <Input
            placeholder={t("descriptionPlaceholder")}
            value={createForm.description}
            onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
          />
          <Button type="submit" disabled={creating}>
            {creating ? t("creating") : t("createUploadSlot")}
          </Button>
          {createError && (
            <div className="md:col-span-4">
              <ErrorBanner>{createError} {t("cloudflareErrorSuffix")}</ErrorBanner>
            </div>
          )}
        </form>
      </Reveal>

      <Reveal delay={100} className="mt-6">
        {loading && <Spinner label={t("loading")} />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {videos && videos.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {videos && videos.length > 0 && (
          <div className="space-y-4">
            {videos.map((video, i) => (
              <Reveal key={video.id} delay={i * 60}>
                <Card hoverable>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-heading font-semibold">{video.title}</p>
                        <Badge variant={statusVariant[video.status]}>{statusLabel[video.status]}</Badge>
                      </div>
                      <p className="mt-1 text-xs text-secondary/50">
                        {video.category || t("uncategorized")} ·{" "}
                        {video.visibility === "tier"
                          ? video.tierAssignments.map((a) => a.tier.name).join(", ") || t("unassigned")
                          : t("clientsCount", { count: video.clientAssignments.length })}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Select
                        value={assignTarget[video.id]?.value || ""}
                        onChange={(e) => {
                          const [mode, value] = e.target.value.split(":");
                          setAssignTarget({ ...assignTarget, [video.id]: { mode: mode as "tier" | "client", value } });
                        }}
                        className="py-1.5 text-xs"
                      >
                        <option value="">{t("assignTo")}</option>
                        <optgroup label={t("tierGroup")}>
                          {tiers.map((tier) => (
                            <option key={tier.id} value={`tier:${tier.id}`}>
                              {tier.name}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label={t("clientGroup")}>
                          {clients.map((c) => (
                            <option key={c.id} value={`client:${c.id}`}>
                              {c.name || c.id}
                            </option>
                          ))}
                        </optgroup>
                      </Select>
                      <Button size="sm" variant="outline" onClick={() => handleAssign(video.id)} disabled={assigningId === video.id}>
                        {assigningId === video.id ? "…" : t("assign")}
                      </Button>
                    </div>
                  </div>
                  {assignError?.id === video.id && (
                    <p className="mt-2 text-xs text-accent-red">{assignError.message}</p>
                  )}
                </Card>
              </Reveal>
            ))}
          </div>
        )}
      </Reveal>
    </div>
  );
}
