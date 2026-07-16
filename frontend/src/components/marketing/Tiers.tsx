import { useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";
import { subscribeWhatsAppUrl } from "@/lib/whatsapp";

// Static marketing copy for now — tier price/features live in the `tiers`
// table (see backend) and are null/admin-editable. Once a public tiers
// endpoint exists this can fetch live data instead of this hardcoded copy.
// `price` mirrors that same null-until-set convention (`null` = "Contact for
// pricing", matching the real DB default) rather than a hardcoded number.
// Names/taglines/features come from messages/{en,ar}.json via useTranslations
// below rather than being hardcoded here.
const tierData: { key: string; price: number | null; featured?: boolean }[] = [
  { key: "silver", price: null },
  { key: "gold", price: null, featured: true },
];

export default function Tiers() {
  const t = useTranslations("tiers");

  const tiers = tierData.map((tier) => {
    const priceText =
      tier.price !== null ? t("perMonth", { price: tier.price.toLocaleString() }) : t("contactForPricing");
    const name = t(`${tier.key}Name` as "silverName" | "goldName");

    return {
      ...tier,
      name,
      tagline: t(`${tier.key}Tagline` as "silverTagline" | "goldTagline"),
      features: [1, 2, 3].map((n) => t(`${tier.key}Feature${n}` as "silverFeature1")),
      priceText,
      whatsappUrl: subscribeWhatsAppUrl(t("whatsappMessage", { tierName: name, priceText })),
    };
  });

  return (
    <section id="tiers" className="border-b border-secondary/10 bg-secondary/5">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <Reveal>
          <SectionHeading subtitle={t("subtitle")}>{t("heading")}</SectionHeading>
        </Reveal>

        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {tiers.map((tier, i) => (
            <Reveal key={tier.key} delay={i * 100}>
              <div
                className={`group rounded-lg border p-8 transition-all duration-300 ease-out hover:-translate-y-2 hover:shadow-2xl ${
                  tier.featured
                    ? "border-accent-gold bg-accent-gold/5 hover:shadow-accent-gold/20"
                    : "border-secondary/10 bg-primary hover:border-accent-gold/40 hover:shadow-accent-gold/10"
                }`}
              >
                <h3 className="font-heading text-2xl font-bold text-accent-gold transition-transform duration-300 group-hover:translate-x-1 rtl:group-hover:-translate-x-1">
                  {tier.name}
                </h3>
                <p className="mt-1 text-secondary/70">{tier.tagline}</p>

                <ul className="mt-6 space-y-3">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm text-secondary/80">
                      <span className="mt-1 text-accent-gold">&#10003;</span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <p className="mt-6 text-sm text-secondary/50">{tier.priceText}</p>

                <Button
                  href={tier.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant={tier.featured ? "primary" : "outline"}
                  size="sm"
                  className="mt-4"
                >
                  {t("subscribe")}
                </Button>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={200} className="mt-10">
          <Button href="#contact" variant="primary">
            {t("contactUs")}
          </Button>
        </Reveal>
      </div>
    </section>
  );
}
