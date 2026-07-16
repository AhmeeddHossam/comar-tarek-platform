"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import SectionHeading from "@/components/ui/SectionHeading";

function FAQItem({ question, answer }: { question: string; answer: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-lg border border-secondary/10 bg-primary transition-colors duration-300 hover:border-accent-gold/30">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="group flex w-full items-center justify-between gap-4 px-5 py-4 text-start"
      >
        <span className="font-heading font-semibold">{question}</span>
        <svg
          aria-hidden
          viewBox="0 0 12 8"
          className={`h-3 w-3 shrink-0 text-secondary/50 transition-transform duration-200 group-hover:text-accent-gold ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M1 1.5L6 6.5L11 1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div
        className={`grid overflow-hidden transition-[grid-template-rows] duration-300 ease-out ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <p className="px-5 pb-4 text-sm text-secondary/70">{answer}</p>
        </div>
      </div>
    </div>
  );
}

// Each item opens/collapses independently (not a single-open accordion) —
// visitors may reasonably want two answers open at once.
export default function FAQ() {
  const t = useTranslations("faq");

  const items = [
    { q: t("billingQ"), a: t("billingA") },
    { q: t("whatsappQ"), a: t("whatsappA") },
    { q: t("tiersQ"), a: t("tiersA") },
    { q: t("cancelQ"), a: t("cancelA") },
    { q: t("gettingStartedQ"), a: t("gettingStartedA") },
    { q: t("resultsQ"), a: t("resultsA") },
  ];

  return (
    <section className="border-b border-secondary/10 bg-secondary/5">
      <div className="mx-auto max-w-3xl px-6 py-20">
        <Reveal>
          <SectionHeading subtitle={t("subtitle")}>{t("heading")}</SectionHeading>
        </Reveal>

        <div className="mt-10 space-y-3">
          {items.map((item, i) => (
            <Reveal key={item.q} delay={i * 60}>
              <FAQItem question={item.q} answer={item.a} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
