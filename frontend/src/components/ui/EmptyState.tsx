import type { ReactNode } from "react";

export default function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-secondary/20 bg-secondary/5 p-10 text-center text-secondary/60">
      {children}
    </div>
  );
}
