import { useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

// A pure feature-comparison table — Tiers.tsx (the pricing cards with the
// WhatsApp Subscribe CTA) is left completely untouched; this is a separate,
// additive section for visitors who want a side-by-side feature breakdown
// before deciding. Rows are keyed to the REAL `feature_flags` (videos,
// workoutProgram, nutrition) plus two cosmetic-only rows (form breakdowns,
// progress tracking) that mirror existing marketing copy — keep this table
// in sync if a tier's flags ever change (see CLAUDE.md §12/§18).
const FEATURE_ROWS = [
  { key: "videos", silver: true, gold: true },
  { key: "formBreakdowns", silver: true, gold: true },
  { key: "progressTracking", silver: true, gold: true },
  { key: "workoutProgram", silver: false, gold: true },
  { key: "nutritionPlan", silver: false, gold: true },
  { key: "foodSwaps", silver: false, gold: true },
] as const;

function Check({ on }: { on: boolean }) {
  return on ? (
    <span className="text-accent-gold" aria-label="yes">
      &#10003;
    </span>
  ) : (
    <span className="text-secondary/30" aria-hidden>
      &mdash;
    </span>
  );
}

export default function TierComparison() {
  const t = useTranslations("tierComparison");
  const tTiers = useTranslations("tiers");

  return (
    <section className="border-b border-secondary/10 bg-primary">
      <div className="mx-auto max-w-4xl px-6 py-20">
        <Reveal>
          <SectionHeading subtitle={t("subtitle")}>{t("heading")}</SectionHeading>
        </Reveal>

        <Reveal delay={100} className="mt-10 overflow-x-auto">
          <table className="w-full min-w-[480px] text-start text-sm">
            <thead>
              <tr className="border-b border-secondary/10">
                <th className="px-4 py-3 text-start font-heading">{t("featureCol")}</th>
                <th className="px-4 py-3 text-center font-heading text-accent-gold">{tTiers("silverName")}</th>
                <th className="px-4 py-3 text-center font-heading text-accent-gold">{tTiers("goldName")}</th>
              </tr>
            </thead>
            <tbody>
              {FEATURE_ROWS.map((row) => (
                <tr key={row.key} className="border-b border-secondary/10 transition-colors duration-200 hover:bg-secondary/5">
                  <td className="px-4 py-3 text-secondary/80">{t(`row_${row.key}`)}</td>
                  <td className="px-4 py-3 text-center">
                    <Check on={row.silver} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <Check on={row.gold} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      </div>
    </section>
  );
}
