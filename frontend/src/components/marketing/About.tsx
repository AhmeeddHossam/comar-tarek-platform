import { useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

export default function About() {
  const t = useTranslations("about");

  return (
    <section id="about" className="border-b border-secondary/10 bg-primary">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <Reveal>
          <SectionHeading subtitle={t("subtitle")}>
            {t("headingPrefix")} <span className="text-accent-gold">{t("name")}</span>
          </SectionHeading>
        </Reveal>
      </div>
    </section>
  );
}
