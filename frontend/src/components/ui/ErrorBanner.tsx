import type { ReactNode } from "react";

export default function ErrorBanner({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-lg border border-accent-red/40 bg-accent-red/10 p-4 text-sm text-accent-red">
      <span className="mt-0.5">⚠</span>
      <span>{children}</span>
    </div>
  );
}
