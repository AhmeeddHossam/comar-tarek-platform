import { useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

export default function Testimonials() {
  const t = useTranslations("testimonials");

  // photoUrl is local, non-translated static data (like Tiers.tsx's price
  // field) — null until the trainer supplies real client photos (with
  // consent). Falls back to the decorative circle, same pattern as
  // Avatar.tsx's initial-letter fallback.
  const testimonials: { key: string; name: string; result: string; quote: string; photoUrl: string | null }[] = [
    // TODO: replace with a real client photo URL once available
    { key: "t1", name: t("t1Name"), result: t("t1Result"), quote: t("t1Quote"), photoUrl: null },
    // TODO: replace with a real client photo URL once available
    { key: "t2", name: t("t2Name"), result: t("t2Result"), quote: t("t2Quote"), photoUrl: null },
    // TODO: replace with a real client photo URL once available
    { key: "t3", name: t("t3Name"), result: t("t3Result"), quote: t("t3Quote"), photoUrl: null },
  ];

  return (
    <section className="border-b border-secondary/10 bg-primary">
      <div className="mx-auto max-w-6xl px-6 py-20">
        <Reveal>
          <SectionHeading>{t("heading")}</SectionHeading>
        </Reveal>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {testimonials.map((item, i) => (
            <Reveal key={item.key} delay={i * 100}>
              <div className="group rounded-lg border border-secondary/10 bg-secondary/5 p-6 transition-all duration-300 ease-out hover:-translate-y-2 hover:border-accent-gold/40 hover:bg-secondary/[0.08] hover:shadow-xl hover:shadow-accent-gold/10">
                {item.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.photoUrl}
                    alt={item.name}
                    className="mb-4 h-12 w-12 rounded-full object-cover ring-1 ring-accent-gold/40"
                  />
                ) : (
                  <div className="mb-4 h-12 w-12 rounded-full bg-accent-gold/20 transition-colors duration-300 group-hover:bg-accent-gold/40" />
                )}
                <p className="text-sm text-secondary/80">&ldquo;{item.quote}&rdquo;</p>
                <div className="mt-4">
                  <p className="font-heading font-semibold">{item.name}</p>
                  <p className="text-sm text-accent-gold">{item.result}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
