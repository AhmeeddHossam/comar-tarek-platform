"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { apiFetch } from "@/lib/api";
import { ApiError } from "@/lib/apiError";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Badge from "@/components/ui/Badge";
import Spinner from "@/components/ui/Spinner";
import ErrorBanner from "@/components/ui/ErrorBanner";
import EmptyState from "@/components/ui/EmptyState";
import Reveal from "@/components/ui/Reveal";

type Tier = { id: string; key: string; name: string };

type Profile = {
  id: string;
  role: "admin" | "client";
  name: string | null;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  tier: Tier | null;
};

export default function AdminUsersPage() {
  const t = useTranslations("adminUsers");
  const tCommon = useTranslations("dashboardCommon");
  const [users, setUsers] = useState<Profile[] | null>(null);
  const [tiers, setTiers] = useState<Tier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({ email: "", password: "", name: "", tierId: "" });
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [usersData, tiersData] = await Promise.all([
        apiFetch<Profile[]>("/api/admin/users"),
        apiFetch<Tier[]>("/api/admin/tiers"),
      ]);
      setUsers(usersData);
      setTiers(tiersData);
      setForm((f) => ({ ...f, tierId: f.tierId || tiersData[0]?.id || "" }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // See my-plan/page.tsx's VideosSection for why this is intentionally suppressed.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateError(null);
    try {
      await apiFetch("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          email: form.email,
          password: form.password,
          name: form.name,
          role: "client",
          tierId: form.tierId,
        }),
      });
      setForm({ email: "", password: "", name: "", tierId: tiers[0]?.id || "" });
      await load();
    } catch (err) {
      setCreateError(err instanceof ApiError ? err.message : "Failed to create user.");
    } finally {
      setCreating(false);
    }
  }

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>

        <form
          onSubmit={handleCreate}
          className="mt-6 grid gap-4 rounded-lg border border-secondary/10 bg-secondary/5 p-6 transition-colors duration-300 md:grid-cols-2 lg:grid-cols-5"
        >
          <Input
            required
            type="text"
            placeholder={t("namePlaceholder")}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            required
            type="email"
            placeholder={t("emailPlaceholder")}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            dir="ltr"
          />
          <Input
            required
            type="text"
            placeholder={t("passwordPlaceholder")}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            dir="ltr"
          />
          <Select value={form.tierId} onChange={(e) => setForm({ ...form, tierId: e.target.value })}>
            {tiers.map((tier) => (
              <option key={tier.id} value={tier.id}>
                {tier.name}
              </option>
            ))}
          </Select>
          <Button type="submit" disabled={creating}>
            {creating ? t("creating") : t("createClient")}
          </Button>
          {createError && (
            <div className="md:col-span-2 lg:col-span-5">
              <ErrorBanner>{createError}</ErrorBanner>
            </div>
          )}
        </form>
      </Reveal>

      <Reveal delay={100} className="mt-6">
        {loading && <Spinner />}
        {error && <ErrorBanner>{error}</ErrorBanner>}

        {users && users.length === 0 && <EmptyState>{t("empty")}</EmptyState>}

        {users && users.length > 0 && (
          <div className="overflow-x-auto rounded-lg border border-secondary/10">
            <table className="w-full text-start text-sm">
              <thead className="bg-secondary/5 text-secondary/60">
                <tr>
                  <th className="px-4 py-3">{t("colName")}</th>
                  <th className="px-4 py-3">{t("colEmail")}</th>
                  <th className="px-4 py-3">{t("colRole")}</th>
                  <th className="px-4 py-3">{t("colTier")}</th>
                  <th className="px-4 py-3">{t("colActive")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-t border-secondary/10 transition-colors duration-200 hover:bg-secondary/5">
                    <td className="px-4 py-3">{u.name || tCommon("dash")}</td>
                    <td className="px-4 py-3 text-secondary/70" dir="ltr">{u.email || tCommon("dash")}</td>
                    <td className="px-4 py-3">{u.role === "admin" ? t("roleAdmin") : t("roleClient")}</td>
                    <td className="px-4 py-3">{u.tier?.name || tCommon("dash")}</td>
                    <td className="px-4 py-3">
                      <Badge variant={u.isActive ? "green" : "neutral"}>
                        {u.isActive ? tCommon("active") : tCommon("inactive")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {u.role === "client" && (
                        <Link
                          href={`/admin/users/${u.id}/progress`}
                          className="font-semibold text-accent-gold transition-colors duration-200 hover:brightness-110 hover:underline"
                        >
                          {t("progress")}
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Reveal>
    </div>
  );
}
