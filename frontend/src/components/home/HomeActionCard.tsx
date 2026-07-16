import { Link } from "@/i18n/navigation";
import Card from "@/components/ui/Card";
import DirectionalArrow from "@/components/ui/DirectionalArrow";

export default function HomeActionCard({
  title,
  body,
  href,
  cta,
  featured = false,
}: {
  title: string;
  body: string;
  href: string;
  cta: string;
  featured?: boolean;
}) {
  return (
    <Card hoverable featured={featured} className="flex h-full flex-col justify-between">
      <div>
        <h2 className="font-heading text-xl font-bold text-accent-gold">{title}</h2>
        <p className="mt-2 text-sm text-secondary/70">{body}</p>
      </div>
      <Link
        href={href}
        className="mt-6 flex w-fit items-center gap-1.5 font-heading text-sm font-semibold text-accent-gold transition-all duration-200 hover:gap-2.5 hover:brightness-110"
      >
        {cta} <DirectionalArrow direction="forward" />
      </Link>
    </Card>
  );
}
