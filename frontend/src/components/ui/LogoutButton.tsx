"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { notifyMeUpdated } from "@/lib/useMe";

export default function LogoutButton({ className = "" }: { className?: string }) {
  const t = useTranslations("nav");
  const router = useRouter();

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    // The global Header (and any other useMe() consumer) is mounted once at
    // the root layout and never remounts across this navigation, so without
    // this it would keep showing the just-logged-out user's stale name/avatar
    // until a manual page reload.
    notifyMeUpdated();
    router.push("/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      className={`font-heading text-sm font-medium text-secondary/70 transition-colors duration-300 hover:text-accent-red ${className}`}
    >
      {t("logOut")}
    </button>
  );
}
