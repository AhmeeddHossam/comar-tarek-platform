"use client";

import { useTranslations } from "next-intl";
import { useMe } from "@/lib/useMe";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import Reveal from "@/components/ui/Reveal";
import HomeActionCard from "@/components/home/HomeActionCard";

// Shared post-login landing for BOTH roles — proxy.ts sends everyone here
// after login instead of straight into /my-plan or /admin, so there's one
// welcoming "home base" before picking a direction (My Plan vs. Dashboard).
export default function HomePage() {
  const t = useTranslations("home");
  const { me, loading } = useMe();

  if (loading) return <Spinner label={t("loading")} />;
  if (!me) return null;

  const isAdmin = me.role === "admin";

  return (
    <div>
      <Reveal>
        <div className="relative overflow-hidden rounded-2xl border border-secondary/10 bg-gradient-to-br from-accent-gold/15 via-primary to-primary px-6 py-12 sm:px-10 sm:py-16">
          <div className="pointer-events-none absolute -end-24 -top-24 h-64 w-64 rounded-full bg-accent-gold/10 blur-3xl" />
          <p className="relative font-heading text-sm font-semibold uppercase tracking-widest text-accent-gold">
            {isAdmin ? t("adminEyebrow") : t("clientEyebrow")}
          </p>
          <h1 className="relative mt-2 font-heading text-3xl font-extrabold leading-tight md:text-4xl">
            {t("welcomeBack", { name: me.name || t("fallbackName") })}
          </h1>
          <p className="relative mt-3 max-w-xl text-secondary/70">
            {isAdmin ? t("adminSubtitle") : t("clientSubtitle")}
          </p>
          {!isAdmin && me.tier && (
            <div className="relative mt-4">
              <Badge variant="gold">{me.tier.name}</Badge>
            </div>
          )}
        </div>
      </Reveal>

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        {isAdmin ? (
          <>
            <Reveal delay={80}>
              <HomeActionCard
                title={t("dashboardCardTitle")}
                body={t("dashboardCardBody")}
                href="/admin"
                cta={t("goToDashboard")}
              />
            </Reveal>
            <Reveal delay={160}>
              <HomeActionCard
                title={t("profileCardTitle")}
                body={t("profileCardBodyAdmin")}
                href="/admin/profile"
                cta={t("goToProfile")}
              />
            </Reveal>
          </>
        ) : (
          <>
            <Reveal delay={80}>
              <HomeActionCard
                title={t("myPlanCardTitle")}
                body={t("myPlanCardBody")}
                href="/my-plan"
                cta={t("goToMyPlan")}
                featured
              />
            </Reveal>
            <Reveal delay={160}>
              <HomeActionCard
                title={t("profileCardTitle")}
                body={t("profileCardBody")}
                href="/profile"
                cta={t("goToProfile")}
              />
            </Reveal>
            <Reveal delay={240}>
              <HomeActionCard
                title={t("progressCardTitle")}
                body={t("progressCardBody")}
                href="/progress"
                cta={t("goToProgress")}
              />
            </Reveal>
          </>
        )}
      </div>
    </div>
  );
}
