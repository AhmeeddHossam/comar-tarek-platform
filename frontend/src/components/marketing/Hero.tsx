import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";

export default function Hero() {
  const t = useTranslations("hero");

  return (
    <section className="relative flex h-screen items-center overflow-hidden border-b border-secondary/10">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-accent-gold/10 via-transparent to-transparent" />

      <Reveal className="relative mx-auto flex max-w-6xl flex-col gap-6 px-6">
        <h1 className="max-w-2xl font-heading text-4xl font-extrabold leading-tight md:text-6xl">
          {t("titleLine1")}
          <br />
          <span className="text-accent-gold">{t("titleLine2")}</span>
        </h1>

        <p className="max-w-xl text-lg text-secondary/70">{t("subtitle")}</p>

        <div className="flex flex-wrap gap-4 pt-2">
          <Button href="#tiers" variant="primary">
            {t("bookConsultation")}
          </Button>
          <Button href="#tiers" variant="outline">
            {t("startToday")}
          </Button>
        </div>
      </Reveal>
    </section>
  );
}
