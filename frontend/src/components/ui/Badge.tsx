import type { ReactNode } from "react";

type Variant = "gold" | "green" | "red" | "neutral";

const variants: Record<Variant, string> = {
  gold: "bg-accent-gold/15 text-accent-gold border-accent-gold/40",
  green: "bg-green-500/15 text-green-400 border-green-500/40",
  red: "bg-accent-red/15 text-accent-red border-accent-red/40",
  neutral: "bg-secondary/10 text-secondary/70 border-secondary/20",
};

export default function Badge({ children, variant = "neutral" }: { children: ReactNode; variant?: Variant }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${variants[variant]}`}
    >
      {children}
    </span>
  );
}
