"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import Avatar from "./Avatar";
import LogoutButton from "./LogoutButton";

type UserMenuLink = { label: string; href: string };

export default function UserMenu({
  name,
  avatarUrl,
  links,
  placement = "bottom",
}: {
  name?: string | null;
  avatarUrl?: string | null;
  links: UserMenuLink[];
  /** "top" opens the dropdown above the trigger — use when pinned near the bottom of the viewport (e.g. the admin sidebar). */
  placement?: "top" | "bottom";
}) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t("openUserMenu")}
        className="group flex items-center gap-1.5 rounded-full transition-opacity duration-200 hover:opacity-80"
      >
        <Avatar name={name} avatarUrl={avatarUrl} size="sm" />
        <svg
          aria-hidden
          viewBox="0 0 12 8"
          className={`h-2.5 w-2.5 text-secondary/50 transition-transform duration-200 group-hover:text-accent-gold ${open ? "rotate-180" : ""}`}
        >
          <path
            d="M1 1.5L6 6.5L11 1.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      <div
        role="menu"
        className={`absolute end-0 z-50 w-44 rounded-md border border-secondary/10 bg-primary shadow-lg shadow-black/20 transition-all duration-150 ease-out ${
          placement === "top"
            ? "bottom-full mb-2 origin-bottom-right rtl:origin-bottom-left"
            : "top-full mt-2 origin-top-right rtl:origin-top-left"
        } ${open ? "scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}
      >
        <nav className="flex flex-col py-1">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="px-4 py-2 text-start font-heading text-sm text-secondary/80 transition-colors duration-150 hover:bg-secondary/5 hover:text-accent-gold"
            >
              {link.label}
            </Link>
          ))}
          <LogoutButton className="w-full rounded px-4 py-2 text-start hover:bg-accent-red/10" />
        </nav>
      </div>
    </div>
  );
}
