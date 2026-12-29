"use client";

import { Crown, LogOut } from "lucide-react";
import { ProfileForm } from "@/components/profile-form";
import { Button, Card, PageHeader } from "@/components/ui";
import { usePlus } from "@/lib/hooks";
import { usePrefs } from "@/lib/store/prefs";
import { useStore } from "@/lib/store/store";

export default function ProfilePage() {
  const { db, backend, email, signOut } = useStore();
  const { t, fmtDate } = usePrefs();
  const plus = usePlus();
  const me = db.profiles[0];

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <PageHeader title={t("profileTitle")} sub={t(backend === "supabase" ? "profileSub" : "profileSubLocal")} />
      <Card>
        <ProfileForm submitLabel={t("save")}>
          <div className="min-w-0 max-w-full">
            {me?.username && (
              <div className="t-label">
                <bdi dir="ltr">@{me.username}</bdi>
              </div>
            )}
            {email && (
              <div className="truncate t-caption text-ink-muted">
                <bdi dir="ltr">{email}</bdi>
              </div>
            )}
          </div>
        </ProfileForm>
      </Card>
      {backend === "supabase" && (
        <>
          <Card className="flex flex-wrap items-center gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-accent text-accent-ink">
              <Crown className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="t-label">{t("plusName")}</div>
              <div className="t-caption text-ink-muted">
                {plus.active ? t("plusUntil", { d: fmtDate(plus.expiresAt!, { day: "numeric", month: "long", year: "numeric" }) }) : t("plusNone")}
              </div>
            </div>
            <Button href="/plus">{t("details")}</Button>
          </Card>
          <Button className="self-start" icon={<LogOut className="size-4" />} onClick={signOut}>
            {t("signOut")}
          </Button>
        </>
      )}
    </div>
  );
}
