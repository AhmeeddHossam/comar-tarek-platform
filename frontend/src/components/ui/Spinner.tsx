export default function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 py-6 text-secondary/60">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-accent-gold/30 border-t-accent-gold" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
