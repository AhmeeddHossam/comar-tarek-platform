"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useMe } from "@/lib/useMe";
import UserMenu from "@/components/ui/UserMenu";
import LogoutButton from "@/components/ui/LogoutButton";
import LanguageToggle from "@/components/ui/LanguageToggle";
import Badge from "@/components/ui/Badge";

export default function Header() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const { me, loading } = useMe();
  const [menuOpen, setMenuOpen] = useState(false);

  // "About" is a same-page anchor everywhere; "Home" always points at "/".
  // Logged-in users get exactly one extra, role-specific destination —
  // clients get "My Plan" (the nutrition + videos hub), admins get
  // "Dashboard" (the stats + sidebar section) — instead of the anonymous
  // "My Plan → /login" teaser link.
  const navLinks = [
    { label: t("home"), href: "/" },
    ...(me?.role === "admin"
      ? [{ label: t("dashboard"), href: "/admin" }]
      : [{ label: t("myPlan"), href: me ? "/my-plan" : "/login" }]),
    { label: t("about"), href: "#about" },
  ];

  const userLinks =
    me?.role === "admin"
      ? [{ label: t("profile"), href: "/admin/profile" }]
      : [
          { label: t("profile"), href: "/profile" },
          { label: t("progress"), href: "/progress" },
        ];

  // Falls back to whichever nav link matches the current route. "About" is an
  // in-page anchor rather than a route, so it's only ever reached by clicking
  // it (handled below) — it's never the default for a fresh page load.
  function defaultActiveHref(path: string) {
    const match = navLinks.find((link) => link.href === path);
    return match ? match.href : "/";
  }

  const [activeHref, setActiveHref] = useState(() => defaultActiveHref(pathname));

  // Re-sync whenever the route itself changes (e.g. navigating to /login,
  // or back to / via the browser's back button) — but a same-page anchor
  // click (About) intentionally isn't a route change, so it's left alone
  // here and only ever set by the onClick handler below. Adjusting state
  // during render (React's recommended pattern) instead of in an effect
  // avoids an extra render pass.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setActiveHref(defaultActiveHref(pathname));
  }

  return (
    <header className="sticky top-0 z-50 border-b border-secondary/10 bg-primary/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link
          href="/"
          onClick={() => setActiveHref("/")}
          className="font-heading text-lg font-bold tracking-wide text-accent-gold transition-transform duration-300 hover:scale-105"
        >
          {t("brand")}
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => {
            const isActive = activeHref === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setActiveHref(link.href)}
                className={`group relative font-heading text-sm font-medium transition-colors duration-300 ${
                  isActive ? "text-accent-gold" : "text-secondary/80 hover:text-accent-gold"
                }`}
              >
                {link.label}
                <span
                  className={`absolute -bottom-1 start-0 h-px w-full origin-left rtl:origin-right bg-accent-gold transition-transform duration-300 ease-out ${
                    isActive ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                  }`}
                />
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <div className="hidden md:block">
            <LanguageToggle />
          </div>

          {!loading && me ? (
            <div className="hidden items-center gap-3 md:flex">
              {me.tier && <Badge variant="gold">{me.tier.name}</Badge>}
              <UserMenu name={me.name} avatarUrl={me.avatarUrl} links={userLinks} />
            </div>
          ) : (
            <Link
              href="/login"
              onClick={() => setActiveHref("/login")}
              className="hidden rounded-md border border-accent-gold px-4 py-2 font-heading text-sm font-semibold text-accent-gold transition-all duration-300 hover:-translate-y-0.5 hover:bg-accent-gold hover:text-primary hover:shadow-lg hover:shadow-accent-gold/30 md:inline-flex"
            >
              {t("login")}
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={t("toggleMenu")}
            aria-expanded={menuOpen}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-secondary/20 text-secondary transition-colors duration-300 hover:border-accent-gold hover:text-accent-gold md:hidden"
          >
            <span className="sr-only">{t("toggleMenu")}</span>
            {menuOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      <div
        className={`grid overflow-hidden border-secondary/10 transition-[grid-template-rows] duration-300 ease-out md:hidden ${
          menuOpen ? "grid-rows-[1fr] border-t" : "grid-rows-[0fr]"
        }`}
      >
        <nav className="flex flex-col gap-1 overflow-hidden px-6 py-4">
          {navLinks.map((link) => {
            const isActive = activeHref === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => {
                  setActiveHref(link.href);
                  setMenuOpen(false);
                }}
                className={`relative rounded-md px-2 py-2 font-heading text-sm font-medium transition-colors duration-300 ${
                  isActive ? "text-accent-gold" : "text-secondary/80 hover:bg-secondary/5 hover:text-accent-gold"
                }`}
              >
                {isActive && (
                  <span className="absolute inset-y-0 start-0 w-1 rounded-full bg-accent-gold" />
                )}
                {link.label}
              </Link>
            );
          })}
          {!loading && me ? (
            <>
              {me.tier && (
                <div className="px-2 py-1">
                  <Badge variant="gold">{me.tier.name}</Badge>
                </div>
              )}
              {userLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-md px-2 py-2 font-heading text-sm font-medium text-secondary/80 transition-colors duration-300 hover:bg-secondary/5 hover:text-accent-gold"
                >
                  {link.label}
                </Link>
              ))}
              <LogoutButton className="mt-2 rounded-md border border-accent-red/40 px-2 py-2 text-center hover:bg-accent-red hover:text-secondary" />
            </>
          ) : (
            <Link
              href="/login"
              onClick={() => {
                setActiveHref("/login");
                setMenuOpen(false);
              }}
              className="mt-2 rounded-md border border-accent-gold px-2 py-2 text-center font-heading text-sm font-semibold text-accent-gold transition-colors duration-300 hover:bg-accent-gold hover:text-primary"
            >
              {t("login")}
            </Link>
          )}

          <div className="mt-2 flex justify-center">
            <LanguageToggle />
          </div>
        </nav>
      </div>
    </header>
  );
}
