"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { createClient } from "@/lib/supabase/client";
import { notifyMeUpdated } from "@/lib/useMe";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import ErrorBanner from "@/components/ui/ErrorBanner";
import Reveal from "@/components/ui/Reveal";

export default function LoginPage() {
  const t = useTranslations("auth");
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });

    if (signInError) {
      // Generic message regardless of cause — no self-signup exists, so
      // never hint at whether an email is registered.
      setError(t("invalidCredentials"));
      setLoading(false);
      return;
    }

    // The global Header (and any other useMe() consumer) is mounted once at
    // the root layout and never remounts across this navigation, so without
    // this it would keep showing the previous session's stale name/avatar
    // (or the anonymous "Login" state) until a manual page reload.
    notifyMeUpdated();

    // Shared post-login landing for both roles — /home adapts its own
    // content by role (client vs. admin), so no branching needed here.
    router.push("/home");
    router.refresh();
  }

  return (
    <div className="flex flex-1 items-center justify-center bg-primary px-6 py-12">
      <Reveal className="w-full max-w-sm">
        <Card>
          <h1 className="font-heading text-2xl font-bold">{t("heading")}</h1>
          <p className="mt-2 text-sm text-secondary/60">{t("subtitle")}</p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <div>
              <label htmlFor="email" className="mb-1 block text-sm text-secondary/70">
                {t("emailLabel")}
              </label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("emailPlaceholder")}
                dir="ltr"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-sm text-secondary/70">
                {t("passwordLabel")}
              </label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                dir="ltr"
              />
            </div>

            {error && <ErrorBanner>{error}</ErrorBanner>}

            <Button type="submit" disabled={loading} className="w-full">
              {loading ? t("submitting") : t("submit")}
            </Button>
          </form>
        </Card>
      </Reveal>
    </div>
  );
}
