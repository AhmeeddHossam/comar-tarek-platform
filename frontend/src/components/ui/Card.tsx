import type { ComponentPropsWithoutRef } from "react";

type CardProps = {
  /** Adds a lift + gold glow on hover — use for clickable/list items, not static containers like forms. */
  hoverable?: boolean;
  /** Gives the card a gold-tinted "featured" treatment (e.g. the active/primary item in a list). */
  featured?: boolean;
} & ComponentPropsWithoutRef<"div">;

export default function Card({ hoverable = false, featured = false, className = "", ...props }: CardProps) {
  const base = "rounded-lg border p-6 transition-all duration-300 ease-out";
  const tone = featured
    ? "border-accent-gold bg-accent-gold/5"
    : "border-secondary/10 bg-secondary/5";
  const hover = hoverable
    ? "hover:-translate-y-1 hover:border-accent-gold/40 hover:shadow-lg hover:shadow-accent-gold/10"
    : "";

  return <div className={`${base} ${tone} ${hover} ${className}`} {...props} />;
}
