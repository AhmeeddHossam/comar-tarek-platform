"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

// Uses logical inset (`start-0`/`start-1/2`, i.e. `inset-inline-start`) for
// the sliding highlight instead of a `translate-x` transform — a physical
// transform wouldn't auto-flip for `dir="rtl"` the way a logical inset does,
// so this stays correct in both directions with no dir-specific branching.
export default function LanguageToggle() {
  const locale = useLocale();
  const t = useTranslations("languageToggle");
  const router = useRouter();
  const pathname = usePathname();

  function switchTo(nextLocale: string) {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div
      role="group"
      aria-label="Language"
      className="relative inline-flex items-center rounded-full border border-secondary/20 bg-secondary/5 p-0.5 text-xs font-semibold"
    >
      <span
        aria-hidden
        className={`absolute inset-y-0.5 w-8 rounded-full bg-accent-gold transition-[inset-inline-start] duration-300 ease-out ${
          locale === "ar" ? "start-1/2" : "start-0.5"
        }`}
      />
      {routing.locales.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => switchTo(l)}
          aria-pressed={locale === l}
          className={`relative z-10 w-8 rounded-full py-1 text-center transition-colors duration-300 ${
            locale === l ? "text-primary" : "text-secondary/70 hover:text-accent-gold"
          }`}
        >
          {t(l)}
        </button>
      ))}
    </div>
  );
}
