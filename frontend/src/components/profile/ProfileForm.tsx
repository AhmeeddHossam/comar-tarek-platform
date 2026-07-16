"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import { createClient } from "@/lib/supabase/client";
import { useMe, notifyMeUpdated } from "@/lib/useMe";
import Avatar from "@/components/ui/Avatar";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import Input from "@/components/ui/Input";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";
import DirectionalArrow from "@/components/ui/DirectionalArrow";
import AvatarCropper from "@/components/profile/AvatarCropper";

type PlanSummary = { id: string; title: string; meals: { id: string; items: unknown[] }[] };

// Shared by both (client)/profile (clients) and admin/profile (admin's own
// account) — the plan-summary card only renders when `me.tier` has the
// nutrition flag, which is naturally never true for an admin profile, so no
// role branching is needed here.
export default function ProfileForm() {
  const t = useTranslations("profile");
  const tCommon = useTranslations("dashboardCommon");
  const { me, loading, refresh } = useMe();

  const [name, setName] = useState("");
  // Re-sync the editable field whenever the fetched name changes (initial
  // load, or after a refresh) using React's "adjust state during render"
  // pattern (see marketing Header's activeHref for the same technique)
  // instead of a useEffect, which would need an eslint-disable for the
  // set-state-in-effect rule.
  const [prevMeName, setPrevMeName] = useState<string | null | undefined>(undefined);
  if (me?.name !== prevMeName) {
    setPrevMeName(me?.name);
    setName(me?.name || "");
  }
  const [savingName, setSavingName] = useState(false);
  const [nameSaved, setNameSaved] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [plan, setPlan] = useState<PlanSummary | null>(null);
  const [planLoading, setPlanLoading] = useState(false);

  const hasNutrition = Boolean(me?.tier?.featureFlags?.nutrition);

  const loadPlanSummary = useCallback(async () => {
    if (!hasNutrition) return;
    setPlanLoading(true);
    try {
      setPlan(await apiFetch<PlanSummary>("/api/client/nutrition/my-plan"));
    } catch {
      setPlan(null);
    } finally {
      setPlanLoading(false);
    }
  }, [hasNutrition]);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadPlanSummary();
  }, [loadPlanSummary]);

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    setSavingName(true);
    setNameError(null);
    setNameSaved(false);
    try {
      await apiFetch("/api/client/me", { method: "PATCH", body: JSON.stringify({ name: name.trim() }) });
      notifyMeUpdated();
      setNameSaved(true);
      setTimeout(() => setNameSaved(false), 2000);
    } catch (err) {
      setNameError(err instanceof ApiError ? err.message : t("failedSaveName"));
    } finally {
      setSavingName(false);
    }
  }

  function handleSelectFile(file: File | null) {
    if (!file) return;
    setAvatarError(null);

    if (!file.type.startsWith("image/")) {
      setAvatarError(t("chooseImageFile"));
      return;
    }

    // Opens the crop modal instead of uploading immediately — the actual
    // upload happens in handleCropped once the user confirms the crop.
    setCropFile(file);
  }

  async function handleCropped(blob: Blob) {
    setCropFile(null);
    if (!me) return;

    const objectUrl = URL.createObjectURL(blob);
    setPreviewUrl(objectUrl);
    setUploading(true);

    try {
      const supabase = createClient();
      // Fixed filename per user (upsert) — avoids accumulating orphaned
      // objects in Storage every time someone changes their avatar. Path
      // must start with the caller's own uid to satisfy the avatars bucket's
      // RLS write policy (see prisma/rls-policies.sql). Cropped output is
      // always a JPEG (see AvatarCropper), so the extension is fixed too.
      const path = `${me.id}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage.from("avatars").upload(path, blob, {
        upsert: true,
        cacheControl: "3600",
        contentType: "image/jpeg",
      });
      if (uploadError) throw uploadError;

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(path);
      // Cache-bust so the new image shows immediately instead of whatever
      // was cached for this same URL before the upsert.
      const avatarUrl = `${publicUrl}?v=${Date.now()}`;

      await apiFetch("/api/client/me", { method: "PATCH", body: JSON.stringify({ avatarUrl }) });
      notifyMeUpdated();
      await refresh();
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : t("failedUploadAvatar"));
    } finally {
      setUploading(false);
      URL.revokeObjectURL(objectUrl);
      setPreviewUrl(null);
    }
  }

  if (loading) return <Spinner label={t("loadingProfile")} />;
  if (!me) return null;

  return (
    <div className="space-y-6">
      <Reveal>
        <Card>
          <div className="flex flex-wrap items-center gap-6">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleSelectFile(e.dataTransfer.files?.[0] || null);
              }}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              aria-label={t("changeAvatar")}
              className={`group relative cursor-pointer rounded-full transition-all duration-300 ${
                dragOver ? "ring-2 ring-accent-gold ring-offset-2 ring-offset-primary" : ""
              }`}
            >
              <Avatar name={me.name} avatarUrl={previewUrl || me.avatarUrl} size="lg" />
              <div className="absolute inset-0 flex items-center justify-center rounded-full bg-primary/0 text-xs font-semibold text-secondary opacity-0 transition-all duration-300 group-hover:bg-primary/60 group-hover:opacity-100">
                {uploading ? t("uploading") : t("change")}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleSelectFile(e.target.files?.[0] || null)}
              />
            </div>

            <div>
              <p className="font-heading text-xl font-bold">{me.name || t("unnamed")}</p>
              {me.tier && (
                <div className="mt-1">
                  <Badge variant="gold">{me.tier.name}</Badge>
                </div>
              )}
              <p className="mt-2 text-xs text-secondary/50">{t("dragHint")}</p>
              {avatarError && <p className="mt-1 text-xs text-accent-red">{avatarError}</p>}
            </div>
          </div>
        </Card>
      </Reveal>

      <Reveal delay={80}>
        <Card>
          <h2 className="font-heading text-lg font-semibold">{t("nameHeading")}</h2>
          <form onSubmit={handleSaveName} className="mt-3 flex flex-wrap items-center gap-3">
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="max-w-xs"
              placeholder={t("namePlaceholder")}
            />
            <Button type="submit" size="sm" disabled={savingName || !name.trim()}>
              {savingName ? tCommon("saving") : t("saveName")}
            </Button>
            {nameSaved && <span className="text-sm text-accent-gold">{tCommon("saved")}</span>}
          </form>
          {nameError && (
            <div className="mt-3">
              <ErrorBanner>{nameError}</ErrorBanner>
            </div>
          )}
        </Card>
      </Reveal>

      {hasNutrition && (
        <Reveal delay={160}>
          <Card>
            <h2 className="font-heading text-lg font-semibold">{t("yourPlanHeading")}</h2>
            {planLoading && <Spinner label={t("loadingPlanSummary")} />}
            {!planLoading && plan && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p className="text-secondary/70">
                  <span className="font-semibold text-secondary">{plan.title}</span> — {t("mealsCount", { count: plan.meals.length })}
                </p>
                <Link
                  href="/my-plan"
                  className="flex items-center gap-1 text-sm font-semibold text-accent-gold transition-colors duration-200 hover:brightness-110 hover:underline"
                >
                  {t("viewFullPlan")} <DirectionalArrow direction="forward" />
                </Link>
              </div>
            )}
            {!planLoading && !plan && <p className="mt-3 text-secondary/60">{t("noActivePlan")}</p>}
          </Card>
        </Reveal>
      )}

      {cropFile && (
        <AvatarCropper file={cropFile} onCancel={() => setCropFile(null)} onCropped={handleCropped} />
      )}
    </div>
  );
}
