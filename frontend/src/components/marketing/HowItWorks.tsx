import { useTranslations } from "next-intl";
import Card from "@/components/ui/Card";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

export default function HowItWorks() {
  const t = useTranslations("howItWorks");

  const steps = [
    { title: t("messageTitle"), body: t("messageBody") },
    { title: t("assignedTitle"), body: t("assignedBody") },
    { title: t("loginTitle"), body: t("loginBody") },
    { title: t("startTitle"), body: t("startBody") },
  ];

  return (
    <section className="border-b border-secondary/10 bg-secondary/5">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <Reveal>
          <SectionHeading subtitle={t("subtitle")}>{t("heading")}</SectionHeading>
        </Reveal>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <Reveal key={step.title} delay={i * 100}>
              <Card>
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-gold/15 font-heading text-sm font-bold text-accent-gold">
                  {i + 1}
                </div>
                <h3 className="mt-3 font-heading text-lg font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-secondary/70">{step.body}</p>
              </Card>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
