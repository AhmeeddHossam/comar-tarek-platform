import type { ComponentPropsWithoutRef } from "react";

export default function Select({ className = "", ...props }: ComponentPropsWithoutRef<"select">) {
  return (
    <select
      className={`w-full rounded-md border border-secondary/20 bg-primary px-3 py-2 text-sm text-secondary transition-colors duration-300 hover:border-secondary/30 focus:border-accent-gold focus:outline-none ${className}`}
      {...props}
    />
  );
}
