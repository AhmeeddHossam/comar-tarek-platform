import { useTranslations } from "next-intl";
import Reveal from "@/components/ui/Reveal";
import ProfileForm from "@/components/profile/ProfileForm";

export default function AdminProfilePage() {
  const t = useTranslations("profile");

  return (
    <div>
      <Reveal>
        <h1 className="font-heading text-3xl font-bold">{t("heading")}</h1>
      </Reveal>
      <div className="mt-6">
        <ProfileForm />
      </div>
    </div>
  );
}
