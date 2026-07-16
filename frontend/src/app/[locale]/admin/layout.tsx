"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

function isLinkActive(pathname: string, href: string) {
  return href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);
}

function NavLinks({ pathname, navLinks }: { pathname: string; navLinks: { label: string; href: string }[] }) {
  return (
    <>
      {navLinks.map((link) => {
        const isActive = isLinkActive(pathname, link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded-md px-3 py-2 font-heading text-sm font-medium whitespace-nowrap transition-all duration-300 ${
              isActive
                ? "bg-accent-gold/10 text-accent-gold"
                : "text-secondary/70 hover:bg-secondary/5 hover:text-accent-gold"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </>
  );
}

// The global Header (rendered once in the root layout) already provides the
// brand link, language toggle, and avatar/profile menu everywhere, including
// here — this layout only adds the admin-specific section nav, so there's no
// duplicate top bar/user menu anymore.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = useTranslations("nav");
  const pathname = usePathname();

  const navLinks = [
    { label: t("dashboard"), href: "/admin" },
    { label: t("users"), href: "/admin/users" },
    { label: t("tiers"), href: "/admin/tiers" },
    { label: t("videos"), href: "/admin/videos" },
    { label: t("foods"), href: "/admin/foods" },
    { label: t("nutritionPlans"), href: "/admin/nutrition-plans" },
    { label: t("programs"), href: "/admin/programs" },
  ];

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      {/* Mobile: a slim horizontal-scroll pill strip instead of the desktop
          sidebar — no collapse/expand needed since it's already compact. */}
      <nav className="flex gap-1 overflow-x-auto border-b border-secondary/10 px-4 py-3 md:hidden">
        <NavLinks pathname={pathname} navLinks={navLinks} />
      </nav>

      {/* Desktop sidebar — flips to the visual right automatically under
          dir="rtl" since this is a plain (non flex-row-reverse) flex row;
          `border-e` (not `border-r`) keeps the divider on the edge that
          actually faces the main content in both directions. */}
      <aside className="hidden shrink-0 flex-col border-e border-secondary/10 bg-primary md:flex md:w-64">
        <p className="px-6 pb-2 pt-6 font-heading text-xs font-semibold uppercase tracking-wider text-secondary/40">
          {t("brandAdmin")}
        </p>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          <NavLinks pathname={pathname} navLinks={navLinks} />
        </nav>
      </aside>

      <main className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-6xl px-6 py-10">{children}</div>
      </main>
    </div>
  );
}
