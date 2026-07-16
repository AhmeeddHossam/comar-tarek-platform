import { Link } from "@/i18n/navigation";
import type { ComponentPropsWithoutRef } from "react";

type Variant = "primary" | "outline" | "danger" | "ghost";
type Size = "md" | "sm";

const base =
  "inline-flex items-center justify-center rounded-md font-heading font-semibold transition-all duration-300 ease-out hover:-translate-y-0.5 active:translate-y-0 active:duration-75 disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0";

const sizes: Record<Size, string> = {
  md: "px-6 py-3 text-base",
  sm: "px-3 py-1.5 text-xs",
};

const variants: Record<Variant, string> = {
  primary:
    "bg-accent-gold text-primary shadow-md shadow-accent-gold/20 hover:shadow-lg hover:shadow-accent-gold/40 hover:brightness-110",
  outline:
    "border border-secondary/30 text-secondary hover:border-accent-gold hover:text-accent-gold hover:shadow-lg hover:shadow-accent-gold/10",
  danger:
    "border border-accent-red/40 text-accent-red hover:border-accent-red hover:bg-accent-red hover:text-secondary hover:shadow-lg hover:shadow-accent-red/20",
  ghost: "text-secondary/70 hover:text-accent-gold",
};

type ButtonProps = {
  variant?: Variant;
  size?: Size;
  href?: string;
  /** Only used when `href` is set (e.g. "_blank" for external links like WhatsApp). */
  target?: ComponentPropsWithoutRef<"a">["target"];
  rel?: string;
} & ComponentPropsWithoutRef<"button">;

export default function Button({
  variant = "primary",
  size = "md",
  href,
  target,
  rel,
  className = "",
  ...props
}: ButtonProps) {
  const classes = `${base} ${sizes[size]} ${variants[variant]} ${className}`;

  if (href) {
    return (
      <Link href={href} target={target} rel={rel} className={classes}>
        {props.children}
      </Link>
    );
  }

  return <button className={classes} {...props} />;
}
