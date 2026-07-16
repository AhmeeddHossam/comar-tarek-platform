import { useTranslations } from "next-intl";

export default function Footer() {
  const t = useTranslations("footer");

  return (
    <footer id="contact" className="bg-primary">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="font-heading text-2xl font-bold">{t("heading")}</h2>
        <p className="mt-2 max-w-md text-secondary/70">{t("subtitle")}</p>

        {/* TODO: replace with real contact details/socials */}
        <div className="mt-6 flex flex-wrap gap-6 text-sm text-secondary/70">
          <span dir="ltr" className="inline-block">
            {t("email")}
          </span>
        </div>

        <p className="mt-12 text-xs text-secondary/40">{t("copyright", { year: new Date().getFullYear() })}</p>
      </div>
    </footer>
  );
}
