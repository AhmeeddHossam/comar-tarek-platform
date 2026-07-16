import type { ReactNode } from "react";

type SectionHeadingProps = {
  children: ReactNode;
  subtitle?: ReactNode;
  className?: string;
};

// Centered section heading with a bold glowing underline that sweeps
// left-to-right on a loop. Used by every marketing section EXCEPT Hero,
// which keeps its left-aligned layout.
export default function SectionHeading({ children, subtitle, className = "" }: SectionHeadingProps) {
  return (
    <div className={`text-center ${className}`}>
      <h2 className="font-heading text-3xl font-bold">{children}</h2>

      <div className="relative mx-auto mt-4 h-1.5 w-24 overflow-hidden rounded-full bg-accent-gold/60 shadow-[0_0_18px_3px_rgba(212,175,55,0.65)]">
        <div className="animate-glow-sweep absolute inset-0 bg-gradient-to-r from-transparent via-white/90 to-transparent" />
      </div>

      {subtitle && <p className="mx-auto mt-4 max-w-xl text-secondary/70">{subtitle}</p>}
    </div>
  );
}
