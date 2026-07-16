import { useTranslations } from "next-intl";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";

type Point = { loggedAt: string; weightKg: number };

// Hand-rolled inline-SVG line chart — no charting library, matching this
// app's existing convention (see admin dashboard's proportional Bar). Stays
// LTR even under Arabic (standard convention for graphs/timelines) — do not
// "fix" this into a mirrored chart under dir="rtl".
export default function ProgressTrendChart({ logs }: { logs: Point[] }) {
  const t = useTranslations("clientProgress");

  const points = logs
    .filter((l) => l.weightKg !== null && l.weightKg !== undefined)
    .slice()
    .sort((a, b) => new Date(a.loggedAt).getTime() - new Date(b.loggedAt).getTime())
    .slice(-20);

  if (points.length < 2) {
    return <EmptyState>{t("notEnoughData")}</EmptyState>;
  }

  const weights = points.map((p) => p.weightKg);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const pad = (max - min) * 0.1 || 1;
  const yMin = min - pad;
  const yMax = max + pad;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? 300 : 20 + i * (560 / (points.length - 1));
    const y = 20 + (1 - (p.weightKg - yMin) / (yMax - yMin)) * 160;
    return { x, y, weightKg: p.weightKg, loggedAt: p.loggedAt };
  });

  const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(" ");

  return (
    <Card>
      <h2 className="font-heading text-lg font-semibold text-accent-gold">{t("trendHeading")}</h2>
      <div dir="ltr" className="mt-3 h-56 w-full">
        <svg viewBox="0 0 600 200" preserveAspectRatio="none" className="h-full w-full">
          <polyline
            points={polylinePoints}
            fill="none"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            className="stroke-accent-gold"
          />
          {coords.map((c) => (
            <circle key={c.loggedAt} cx={c.x} cy={c.y} r={3} className="fill-accent-gold">
              <title>
                {c.weightKg} kg — {new Date(c.loggedAt).toLocaleDateString()}
              </title>
            </circle>
          ))}
        </svg>
        <div className="mt-1 flex justify-between text-xs text-secondary/50">
          <span>{new Date(coords[0].loggedAt).toLocaleDateString()}</span>
          <span>{new Date(coords[coords.length - 1].loggedAt).toLocaleDateString()}</span>
        </div>
      </div>
    </Card>
  );
}
